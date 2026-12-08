// Prueba de carga y escalado (APF3). Ejecutar: k6 run -e BASE_URL=https://tienda.DOMINIO.pe tests/load/k6-carga.js
// Antes de ejecutar, elevar el límite de Cloud Armor (toda la carga sale de una sola IP):
//   gcloud compute security-policies rules update 1000 --security-policy=pol-ecommerce --rate-limit-threshold-count=1000000 --rate-limit-threshold-interval-sec=60
// Al terminar, restaurar con --rate-limit-threshold-count=300
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 50 },    // calentamiento
    { duration: '5m', target: 500 },   // rampa hasta la carga objetivo
    { duration: '5m', target: 500 },   // carga sostenida: aquí deben subir las réplicas
    { duration: '3m', target: 0 },     // descenso: las réplicas vuelven al mínimo
  ],
  thresholds: {
    http_req_duration: ['p(95)<300'],  // RNF03
    http_req_failed: ['rate<0.01'],
  },
};

const BASE = __ENV.BASE_URL;

export default function () {
  const r1 = http.get(`${BASE}/api/catalogo/productos`);
  check(r1, { 'catalogo 200': (r) => r.status === 200 });
  sleep(1);
  if (Math.random() < 0.1) {   // 10 % de las sesiones intenta comprar
    const key = `${__VU}-${__ITER}-${Date.now()}`;
    const r2 = http.post(`${BASE}/api/ordenes`,
      JSON.stringify({ clienteId: __VU, items: [{ sku: 'SKU-001', cantidad: 1 }] }),
      { headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key } });
    check(r2, { 'orden 201': (r) => r.status === 201 });
  }
  sleep(1);
}
