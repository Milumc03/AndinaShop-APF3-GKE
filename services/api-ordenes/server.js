'use strict';
const crypto = require('crypto');
const { createApp, httpJson, listen, log, client, register } = require('./common');
const E = process.env;
const CARRITO_URL = E.CARRITO_URL || 'http://localhost:8081', PAGOS_URL = E.PAGOS_URL || 'http://localhost:8082';
const T_CARRITO = Number(E.HTTP_TIMEOUT_CARRITO_MS || 2000), T_PAGOS = Number(E.HTTP_TIMEOUT_PAGOS_MS || 5000), R_PAGOS = Number(E.HTTP_RETRIES_PAGOS || 3);
const MESSAGING = E.MESSAGING || 'none'; // gcp | http | none
const pedidos = new client.Counter({ name: 'pedidos_creados_total', help: 'Pedidos pagados', registers: [register] });
let pool = null, topic = null;
const mem = new Map(), idem = new Map();
async function init() {
  if (E.DB_HOST) {
    const { Pool } = require('pg');
    pool = new Pool({ host: E.DB_HOST, port: Number(E.DB_PORT || 5432), user: E.DB_USER, password: E.DB_PASSWORD, database: E.DB_NAME || 'ordenes', max: 10, connectionTimeoutMillis: 3000 });
    await pool.query('CREATE TABLE IF NOT EXISTS ordenes (id uuid PRIMARY KEY, clave text UNIQUE, cliente_id text, items jsonb, total numeric(10,2), estado text, creada timestamptz DEFAULT now())');
  } else log('warn', 'DB_HOST no definido: órdenes en memoria (solo desarrollo)');
  if (MESSAGING === 'gcp') { const { PubSub } = require('@google-cloud/pubsub'); topic = new PubSub({ projectId: E.PROJECT_ID }).topic(E.PUBSUB_TOPIC || 'pedido-creado'); }
}
const save = async (o) => { if (pool) await pool.query('INSERT INTO ordenes(id,clave,cliente_id,items,total,estado) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO UPDATE SET estado=EXCLUDED.estado', [o.id, o.clave, o.clienteId, JSON.stringify(o.items), o.total, o.estado]); else mem.set(o.id, o); };
const byKey = async (k) => { if (pool) { const r = (await pool.query('SELECT * FROM ordenes WHERE clave=$1', [k])).rows[0]; return r && { id: r.id, clienteId: r.cliente_id, items: r.items, total: Number(r.total), estado: r.estado }; } return idem.get(k); };
async function publicar(o) {
  const evento = { ordenId: o.id, clienteId: o.clienteId, total: o.total, email: o.email };
  if (MESSAGING === 'gcp') await topic.publishMessage({ json: evento });
  else if (MESSAGING === 'http') await httpJson(`${E.NOTIF_URL}/push`, { method: 'POST', body: { message: { data: Buffer.from(JSON.stringify(evento)).toString('base64'), messageId: crypto.randomUUID() } }, timeoutMs: 2000, retries: 2 });
}
const app = createApp(async () => { if (pool) await pool.query('SELECT 1'); return true; });
app.post('/api/ordenes', async (req, res) => {
  const clave = req.get('Idempotency-Key');
  if (!clave) return res.status(400).json({ error: 'falta_Idempotency-Key' });
  const { clienteId, email } = req.body || {};
  if (!clienteId) return res.status(400).json({ error: 'falta_clienteId' });
  try {
    const previa = await byKey(clave); if (previa) return res.status(200).json(previa); // reintento del cliente: misma respuesta, sin cobrar dos veces
    let items = Array.isArray(req.body.items) ? req.body.items : null;
    if (!items) {
      const c = await httpJson(`${CARRITO_URL}/api/carrito/${encodeURIComponent(clienteId)}`, { timeoutMs: T_CARRITO });
      items = c.data.items || [];
    }
    if (!items.length) return res.status(400).json({ error: 'carrito_vacio' });
    const total = Math.round(items.reduce((a, i) => a + (i.precio ?? 50) * (i.cantidad || 1), 0) * 100) / 100;
    const o = { id: crypto.randomUUID(), clave, clienteId, email, items, total, estado: 'PENDIENTE' };
    await save(o); if (!pool) idem.set(clave, o);
    let pago;
    try { pago = (await httpJson(`${PAGOS_URL}/pagos`, { method: 'POST', body: { ordenId: o.id, monto: total }, timeoutMs: T_PAGOS, retries: R_PAGOS })).data; }
    catch (e) { o.estado = 'RECHAZADA'; await save(o); log('error', 'pago no disponible', { ordenId: o.id, err: e.message }); return res.status(503).json({ error: 'pagos_no_disponible', ordenId: o.id, estado: o.estado }); }
    if (pago.estado !== 'APROBADO') { o.estado = 'RECHAZADA'; await save(o); return res.status(402).json({ error: 'pago_rechazado', ordenId: o.id, estado: o.estado }); }
    o.estado = 'PAGADA'; await save(o); pedidos.inc();
    try { await publicar(o); } catch (e) { log('error', 'no se pudo publicar el evento', { ordenId: o.id, err: e.message }); } // la orden ya está persistida
    log('info', 'orden creada', { ordenId: o.id, total });
    res.status(201).json({ id: o.id, estado: o.estado, total });
  } catch (e) { log('error', 'fallo en orden', { err: e.message }); res.status(503).json({ error: 'servicio_no_disponible' }); }
});
app.get('/api/ordenes/:id', async (req, res) => { const o = pool ? (await pool.query('SELECT * FROM ordenes WHERE id=$1', [req.params.id])).rows[0] : mem.get(req.params.id); o ? res.json(o) : res.status(404).json({ error: 'no_encontrada' }); });
init().then(() => listen(app, 'api-ordenes')).catch((e) => { log('error', 'inicio fallido', { err: e.message }); process.exit(1); });
