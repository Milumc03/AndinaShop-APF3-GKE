# Plataforma de comercio electrónico escalable en Kubernetes (GKE) — AndinaShop

Proyecto final de Servicios Cloud (UTP) · Grupo 09 · Tema 1.

## Estructura del repositorio
```
services/     código fuente, pruebas de salud (/health, /ready), métricas (/metrics) y Dockerfile por microservicio
k8s/          manifiestos: namespace, ConfigMap, ServiceAccounts, Deployments, Services, HPA, PDB, Ingress, NetworkPolicy
monitoring/   PodMonitoring (Managed Prometheus), dashboard de Cloud Monitoring y políticas de alerta (5xx, p95, DLQ)
tests/e2e/    pruebas automatizadas de punta a punta (RF01-RF08, idempotencia y simulación de fallo/DLQ)
tests/load/   script k6 de prueba de carga y autoescalado HPA
scripts/      infra-base.sh, deploy.sh, cleanup.sh e init-db.sql (idempotentes)
docs/         informe APF3, evidencias locales y guion de demostración
docker-compose.yml  orquestación local multi-contenedor con healthchecks
```

## Ejecución local (Docker Compose / Cloud Shell)
1. Levantar los 8 contenedores (frontend, 5 microservicios, PostgreSQL 16 y Redis 7):
   ```bash
   docker compose up --build -d
   docker compose ps
   ```
2. Abrir la tienda web en `http://localhost:8080` (o **Vista previa en el puerto 8080** en Cloud Shell).
3. Ejecutar la suite completa de pruebas E2E (catálogo, carrito, orden, idempotencia, validaciones, métricas y fallo 500):
   ```bash
   BASE_URL=http://localhost:8080 node tests/e2e/e2e.js
   ```
4. Apagar y limpiar el entorno local al finalizar:
   ```bash
   docker compose down
   ```

> **Nota:** En ejecución local los servicios se comunican por HTTP (`MESSAGING=http`) detrás del proxy Nginx en el puerto `8080`; en GKE usan Google Cloud Pub/Sub (`MESSAGING=gcp`).

## Despliegue en Google Cloud (GKE Autopilot)
1. Verificar facturación activa y aprovisionar infraestructura base (idempotente):
   ```bash
   export PROJECT_ID=<proyecto> DB_PASSWORD='<clave-segura>'
   bash scripts/infra-base.sh
   ```
2. Construir imágenes, publicar en Artifact Registry y desplegar cargas en GKE:
   ```bash
   export DOMINIO=tienda.midominio.pe
   bash scripts/deploy.sh
   ```
3. Apuntar el registro DNS A del dominio a la IP global `ip-ecommerce` y esperar a que el `ManagedCertificate` pase a estado `Active`.
4. Configurar canal de notificación, dashboard y alertas siguiendo `monitoring/README.md`.
5. Al concluir la demostración, liberar recursos de cómputo con `bash scripts/cleanup.sh`.
