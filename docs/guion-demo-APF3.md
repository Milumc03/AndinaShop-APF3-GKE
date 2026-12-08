# Guion de la demostración APF3 (10 a 12 minutos)

Cada bloque cubre un criterio de la rúbrica. Ensayar antes y dejar las terminales abiertas.

| Min | Criterio | Qué se muestra | Comando o acción |
|---|---|---|---|
| 0-2 | 1. Orquestación | Cargas en su namespace, Ingress con TLS, manifiestos en el repo | `kubectl get all,ingress -n ecommerce` · abrir `https://tienda.DOMINIO.pe` (candado) · `kubectl get secret,configmap -n ecommerce` |
| 2-4 | 2. Integración | Compra completa de punta a punta | Compra desde el navegador · `kubectl logs -n ecommerce deploy/worker-notificaciones` muestra el evento |
| 4-6 | 2. Manejo de errores | Falla simulada y DLQ | `kubectl scale deploy/api-pagos -n ecommerce --replicas=0` y repetir la compra (timeout y mensaje controlado) · publicar un mensaje inválido y mostrar la suscripción `pedido-creado-dlq-sub` |
| 6-9 | 3. Escalabilidad | HPA bajo carga (antes, elevar el límite de Cloud Armor: ver cabecera de k6-carga.js) | Terminal 1: `kubectl get hpa -n ecommerce -w` · Terminal 2: `k6 run -e BASE_URL=https://tienda.DOMINIO.pe tests/load/k6-carga.js` |
| 9-11 | 4. Monitoreo | Dashboard, logs y alerta | Cloud Monitoring (CPU, memoria, red, latencia, pedidos/min) · Logs Explorer filtrado por namespace · disparar la alerta 5xx con el escenario de `api-pagos` apagado |
| 11-12 | 5. Repositorio | Commits de todos y sin secretos | `git shortlog -sn` · mostrar `.gitignore` y `README.md` |

Antes de la demo: restaurar `api-pagos` a 2 réplicas, verificar que HPA muestre métricas (no `<unknown>`) y que la alerta tenga canal de correo vigente.
Después de la demo: bajar la carga y confirmar que las réplicas regresan al mínimo (scaleDown de 120 s).

## Pendientes antes de entregar
- Datos del informe: sección, URL del repositorio, fechas de versiones, observaciones del APF2.
- Tamaños de imagen (`docker compose build && docker images`).
- Capturas para las Figuras 4, 5, 6, 7, 9, 10 y 11.
- Commits de cada integrante desde su propia cuenta.
- Revisar que la Figura 2 muestre Cloud SQL y Redis conforme a la sección 5.1.
