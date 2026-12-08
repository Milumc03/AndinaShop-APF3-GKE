'use strict';
// Simulador de pasarela de pagos. Aprueba salvo monto > LIMITE o tasa de fallo configurada (FAIL_RATE) para pruebas de resiliencia.
const { createApp, listen, sleep } = require('./common');
const LIMITE = Number(process.env.LIMITE_MONTO || 5000), FAIL_RATE = Number(process.env.FAIL_RATE || 0), LATENCIA = Number(process.env.LATENCIA_MS || 50);
const procesados = new Map(); // idempotencia por ordenId
const app = createApp();
app.post('/pagos', async (req, res) => {
  const { ordenId, monto } = req.body || {};
  if (!ordenId || typeof monto !== 'number' || monto <= 0) return res.status(400).json({ error: 'datos_invalidos' });
  if (procesados.has(ordenId)) return res.json(procesados.get(ordenId));
  await sleep(LATENCIA);
  if (Math.random() < FAIL_RATE) return res.status(503).json({ error: 'pasarela_no_disponible' });
  const r = { ordenId, estado: monto > LIMITE ? 'RECHAZADO' : 'APROBADO', transaccion: `TX-${Date.now()}-${Math.floor(Math.random() * 1e4)}` };
  procesados.set(ordenId, r); res.json(r);
});
listen(app, 'api-pagos');
