// Prueba de punta a punta (Node >= 20).
// Uso con Docker Compose (proxy en 8080): BASE_URL=http://localhost:8080 node tests/e2e/e2e.js
// Uso con servicios locales en puertos separados: node tests/e2e/e2e.js
import { execFileSync } from 'node:child_process';

const base = process.env.BASE_URL;
const B = {
  cat: process.env.CAT || base || 'http://localhost:8080',
  car: process.env.CAR || base || 'http://localhost:8081',
  ord: process.env.ORD || base || 'http://localhost:8083',
  not: process.env.NOT || 'http://localhost:8084'
};

let ok = 0, fail = 0;
const t = (n, c, x = '') => {
  if (c) { ok++; console.log(`PASS  ${n} ${x}`.trim()); }
  else { fail++; console.error(`FAIL  ${n} ${x}`.trim()); }
};
const j = async (u, o) => {
  const r = await fetch(u, o);
  return { s: r.status, d: await r.json().catch(() => ({})) };
};
const H = { 'Content-Type': 'application/json' };

function runInCompose(jsCode) {
  return execFileSync('docker', ['compose', 'exec', '-T', 'api-ordenes', 'node', '-e', jsCode], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim();
}

(async () => {
  try {
    const cat = await j(`${B.cat}/api/catalogo/productos`);
    t('RF01 catálogo lista productos', cat.s === 200 && Array.isArray(cat.d) && cat.d.length > 0, `(${cat.d.length || 0} productos)`);

    const cli = 'cli-' + Date.now();
    const p = cat.d[0];
    const a = await j(`${B.car}/api/carrito/${cli}/items`, {
      method: 'POST',
      headers: H,
      body: JSON.stringify({ sku: p.sku, cantidad: 2, precio: Number(p.precio) })
    });
    t('RF02 agregar al carrito', a.s === 201);

    const key = 'k-' + Date.now();
    const o = await j(`${B.ord}/api/ordenes`, {
      method: 'POST',
      headers: { ...H, 'Idempotency-Key': key },
      body: JSON.stringify({ clienteId: cli, email: 'cliente@andinashop.pe' })
    });
    t('RF03/RF04 orden creada y pagada (flujo e2e)', o.s === 201 && o.d.estado === 'PAGADA', `(id ${o.d.id})`);

    const o2 = await j(`${B.ord}/api/ordenes`, {
      method: 'POST',
      headers: { ...H, 'Idempotency-Key': key },
      body: JSON.stringify({ clienteId: cli })
    });
    t('Idempotencia: reintento no duplica la orden', o2.s === 200 && o2.d.id === o.d.id);

    const sk = await j(`${B.ord}/api/ordenes`, {
      method: 'POST',
      headers: H,
      body: JSON.stringify({ clienteId: cli })
    });
    t('Validación: sin Idempotency-Key responde 400', sk.s === 400);

    const vac = await j(`${B.ord}/api/ordenes`, {
      method: 'POST',
      headers: { ...H, 'Idempotency-Key': 'v' + key },
      body: JSON.stringify({ clienteId: 'vacio-' + cli })
    });
    t('Validación: carrito vacío responde 400', vac.s === 400);

    const rech = await j(`${B.ord}/api/ordenes`, {
      method: 'POST',
      headers: { ...H, 'Idempotency-Key': 'r' + key },
      body: JSON.stringify({ clienteId: cli, items: [{ sku: 'X', cantidad: 1, precio: 9000 }] })
    });
    t('Pago rechazado por monto: responde 402', rech.s === 402 && rech.d.estado === 'RECHAZADA');

    // Comprobaciones internas de métricas y DLQ (directo o vía red interna de Docker Compose)
    let mNot = '', mOrd = '', badStatus = 0;
    try {
      mNot = await (await fetch(`${B.not}/metrics`)).text();
      mOrd = await (await fetch(`${B.ord}/metrics`)).text();
      const bad = await fetch(`${B.not}/push`, {
        method: 'POST',
        headers: H,
        body: JSON.stringify({ message: { data: Buffer.from(JSON.stringify({ ordenId: 'x', simularFallo: true })).toString('base64') } })
      });
      badStatus = bad.status;
    } catch {
      mNot = runInCompose("fetch('http://worker-notificaciones:8080/metrics').then(r=>r.text()).then(t=>console.log(t))");
      mOrd = runInCompose("fetch('http://api-ordenes:8080/metrics').then(r=>r.text()).then(t=>console.log(t))");
      badStatus = Number(runInCompose("const p=Buffer.from(JSON.stringify({ordenId:'x',simularFallo:true})).toString('base64'); fetch('http://worker-notificaciones:8080/push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:{data:p}})}).then(r=>console.log(r.status))"));
    }

    t('RF06 worker envió la notificación', /notificaciones_enviadas_total\{[^}]*\}\s+[1-9]\d*/.test(mNot));
    t('RF08 métrica pedidos_creados_total expuesta', /pedidos_creados_total\{[^}]*\}\s+[1-9]\d*/.test(mOrd));
    t('Worker responde 500 ante fallo (Pub/Sub reintenta y envía a DLQ)', badStatus === 500);
  } catch (err) {
    console.error('Error inesperado en E2E:', err.message);
    fail++;
  }

  console.log(`\nResultado: ${ok} correctas, ${fail} fallidas`);
  process.exit(fail ? 1 : 0);
})();
