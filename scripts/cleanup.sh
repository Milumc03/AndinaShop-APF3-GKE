#!/usr/bin/env bash
# Limpieza controlada de recursos en GCP para evitar costos tras la sustentación APF3.
set -euo pipefail
PROJECT_ID="${PROJECT_ID:?definir PROJECT_ID}"
REGION="${REGION:-southamerica-west1}"

gcloud config set project "$PROJECT_ID"
echo "Eliminando clúster GKE, balanceadores y mensajería en $PROJECT_ID..."
gcloud container clusters delete gke-ecommerce --region="$REGION" --quiet || true
gcloud compute security-policies delete pol-ecommerce --quiet || true
gcloud compute addresses delete ip-ecommerce --global --quiet || true
gcloud pubsub subscriptions delete pedido-creado-notif pedido-creado-dlq-sub --quiet || true
gcloud pubsub topics delete pedido-creado pedido-creado-dlq --quiet || true
echo "Limpieza de cómputo/red completada. Si deseas eliminar también Cloud SQL y Redis, hazlo explícitamente desde consola o CLI."
