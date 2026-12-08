# Observabilidad

Servicios: Google Cloud Managed Service for Prometheus (métricas), Cloud Logging (logs centralizados) y
Cloud Monitoring (dashboard y alertas). Contrato mínimo que cada servicio debe exponer en `/metrics`:

| Métrica | Tipo | Uso |
|---|---|---|
| `http_requests_total{status,method,route}` | counter | tasa de solicitudes y errores |
| `http_request_duration_seconds` | histogram | latencia p50/p95/p99 |
| `pedidos_creados_total` | counter | métrica de negocio (pedidos por minuto) |
| `notificaciones_enviadas_total` y `notificaciones_fallidas_total` | counter | resultado del worker; los mensajes sin procesar se leen de la métrica de Pub/Sub `num_undelivered_messages` |

Crear canal y alertas:

```bash
gcloud beta monitoring channels create --display-name="Correo equipo" \
  --type=email --channel-labels=email_address=equipo@ejemplo.com
gcloud alpha monitoring policies create --policy-from-file=monitoring/alert-5xx.json
gcloud alpha monitoring policies create --policy-from-file=monitoring/alert-latencia-p95.json
```
Reemplazar `CHANNEL_ID` por el identificador devuelto (projects/PROJECT_ID/notificationChannels/ID).

Dashboard y alerta de DLQ:

```bash
gcloud monitoring dashboards create --config-from-file=monitoring/dashboard.json
gcloud alpha monitoring policies create --policy-from-file=monitoring/alert-dlq.json
```
