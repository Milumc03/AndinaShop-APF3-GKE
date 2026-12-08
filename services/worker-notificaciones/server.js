'use strict';
// Consumidor de pedido-creado. Modo gcp: suscripción pull de Pub/Sub. Siempre expone /push (formato push de Pub/Sub) para pruebas locales.
const { createApp, listen, log, client, register } = require('./common');
const enviados = new client.Counter({ name: 'notificaciones_enviadas_total', help: 'Correos enviados', registers: [register] });
const fallidos = new client.Counter({ name: 'notificaciones_fallidas_total', help: 'Procesamientos fallidos', registers: [register] });
const vistos = new Set(); // tolerancia a duplicados (entrega al menos una vez)
async function procesar(evento) {
  if (evento.simularFallo) throw new Error('fallo simulado');
  if (vistos.has(evento.ordenId)) { log('info', 'duplicado ignorado', { ordenId: evento.ordenId }); return; }
  log('info', 'enviando correo de confirmación', { ordenId: evento.ordenId, destino: evento.email || 'sin-correo', total: evento.total });
  vistos.add(evento.ordenId); enviados.inc();
}
const app = createApp();
app.post('/push', async (req, res) => {
  try { const evento = JSON.parse(Buffer.from(req.body.message.data, 'base64').toString()); await procesar(evento); res.status(204).end(); }
  catch (e) { fallidos.inc(); log('error', 'procesamiento fallido', { err: e.message }); res.status(500).json({ error: 'reintentar' }); }
});
if (process.env.MESSAGING === 'gcp') {
  const { PubSub } = require('@google-cloud/pubsub');
  const sub = new PubSub({ projectId: process.env.PROJECT_ID }).subscription(process.env.PUBSUB_SUBSCRIPTION || 'pedido-creado-notif');
  sub.on('message', async (m) => { try { await procesar(JSON.parse(m.data.toString())); m.ack(); } catch (e) { fallidos.inc(); log('error', 'nack', { err: e.message }); m.nack(); } });
  sub.on('error', (e) => log('error', 'suscripción', { err: e.message }));
}
listen(app, 'worker-notificaciones');
