'use strict';
// Utilidades comunes: servidor HTTP, salud, métricas Prometheus, logs JSON y cliente HTTP con timeout y reintentos.
const express = require('express');
const client = require('prom-client');
const SERVICE = process.env.SERVICE_NAME || 'servicio';
const register = new client.Registry();
register.setDefaultLabels({ app: SERVICE });
client.collectDefaultMetrics({ register });
const reqTotal = new client.Counter({ name: 'http_requests_total', help: 'Solicitudes HTTP', labelNames: ['method', 'route', 'status'], registers: [register] });
const reqDur = new client.Histogram({ name: 'http_request_duration_seconds', help: 'Latencia HTTP', labelNames: ['method', 'route', 'status'], buckets: [0.01, 0.05, 0.1, 0.2, 0.3, 0.5, 1, 2, 5], registers: [register] });
const log = (level, msg, extra = {}) => console.log(JSON.stringify({ severity: level.toUpperCase(), service: SERVICE, msg, ...extra, time: new Date().toISOString() }));
function createApp(readyFn = async () => true) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use((req, res, next) => {
    const end = reqDur.startTimer();
    res.on('finish', () => {
      const route = req.route ? (req.baseUrl || '') + req.route.path : 'no_route';
      const labels = { method: req.method, route, status: String(res.statusCode) };
      if (!['/health', '/ready', '/metrics'].includes(req.path)) { reqTotal.inc(labels); end(labels); }
    });
    next();
  });
  app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));
  app.get('/ready', async (_req, res) => { try { (await readyFn()) ? res.status(200).json({ ready: true }) : res.status(503).json({ ready: false }); } catch (e) { res.status(503).json({ ready: false }); } });
  app.get('/metrics', async (_req, res) => { res.set('Content-Type', register.contentType); res.end(await register.metrics()); });
  return app;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// fetch con timeout y reintentos con espera creciente (solo errores transitorios: red, timeout o 5xx)
async function httpJson(url, { method = 'GET', body, headers = {}, timeoutMs = 2000, retries = 0 } = {}) {
  let last;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeoutMs) });
      const data = await res.json().catch(() => ({}));
      if (res.status >= 500 && i < retries) { last = new Error('HTTP ' + res.status); }
      else return { status: res.status, data };
    } catch (e) { last = e; }
    if (i < retries) await sleep(100 * 2 ** i + Math.random() * 50);
  }
  throw last;
}
function listen(app, name) {
  const port = Number(process.env.PORT || 8080);
  const server = app.listen(port, () => log('info', `${name} escuchando en ${port}`));
  process.on('SIGTERM', () => { log('info', 'SIGTERM: cierre ordenado'); server.close(() => process.exit(0)); });
  return server;
}
module.exports = { createApp, httpJson, listen, log, client, register, sleep, SERVICE };
