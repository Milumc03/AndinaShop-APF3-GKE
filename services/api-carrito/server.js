'use strict';
const { createApp, listen, log } = require('./common');
const TTL = 24 * 3600;
const mem = new Map();
let redis = null;
if (process.env.REDIS_HOST) {
  const Redis = require('ioredis');
  redis = new Redis({ host: process.env.REDIS_HOST, port: Number(process.env.REDIS_PORT || 6379), maxRetriesPerRequest: 2, connectTimeout: 3000 });
  redis.on('error', (e) => log('error', 'redis', { err: e.message }));
} else log('warn', 'REDIS_HOST no definido: carrito en memoria (solo desarrollo)');
const load = async (id) => (redis ? JSON.parse((await redis.get(`carrito:${id}`)) || '[]') : mem.get(id) || []);
const save = async (id, items) => (redis ? redis.set(`carrito:${id}`, JSON.stringify(items), 'EX', TTL) : mem.set(id, items));
const app = createApp(async () => (redis ? (await redis.ping()) === 'PONG' : true));
const total = (items) => Math.round(items.reduce((a, i) => a + i.precio * i.cantidad, 0) * 100) / 100;
app.get('/api/carrito/:clienteId', async (req, res) => { try { const items = await load(req.params.clienteId); res.json({ clienteId: req.params.clienteId, items, total: total(items) }); } catch (e) { res.status(503).json({ error: 'carrito_no_disponible' }); } });
app.post('/api/carrito/:clienteId/items', async (req, res) => {
  const { sku, cantidad = 1, precio } = req.body || {};
  if (!sku || !Number.isInteger(cantidad) || cantidad < 1 || typeof precio !== 'number') return res.status(400).json({ error: 'datos_invalidos' });
  try {
    const items = await load(req.params.clienteId); const ex = items.find((i) => i.sku === sku);
    ex ? (ex.cantidad += cantidad) : items.push({ sku, cantidad, precio });
    await save(req.params.clienteId, items); res.status(201).json({ items, total: total(items) });
  } catch (e) { res.status(503).json({ error: 'carrito_no_disponible' }); }
});
app.delete('/api/carrito/:clienteId', async (req, res) => { try { await save(req.params.clienteId, []); res.status(204).end(); } catch (e) { res.status(503).json({ error: 'carrito_no_disponible' }); } });
listen(app, 'api-carrito');
