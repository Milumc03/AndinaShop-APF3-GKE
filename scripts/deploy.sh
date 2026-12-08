#!/usr/bin/env bash
# Despliegue del APF3 en GKE Autopilot. Ejecutar antes scripts/infra-base.sh.
set -euo pipefail
export PROJECT_ID="${PROJECT_ID:?definir PROJECT_ID}"
export DOMINIO="${DOMINIO:?definir DOMINIO, por ejemplo tienda.midominio.pe}"
export REGION="${REGION:-southamerica-west1}"
export PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')

# 1. Clúster GKE Autopilot privado sobre la VPC y subredes
gcloud container clusters describe gke-ecommerce --region="$REGION" >/dev/null 2>&1 ||   gcloud container clusters create-auto gke-ecommerce --region="$REGION"     --network=vpc-ecommerce --subnetwork=subnet-app     --cluster-secondary-range-name=pods --services-secondary-range-name=services     --enable-private-nodes
gcloud container clusters get-credentials gke-ecommerce --region="$REGION"

# 2. Registro de imágenes y publicación
gcloud auth configure-docker "$REGION-docker.pkg.dev" --quiet
gcloud artifacts repositories describe ecommerce --location="$REGION" >/dev/null 2>&1 ||   gcloud artifacts repositories create ecommerce --repository-format=docker --location="$REGION"

for s in frontend api-catalogo api-carrito api-ordenes api-pagos worker-notificaciones; do
  docker build -t "$REGION-docker.pkg.dev/$PROJECT_ID/ecommerce/$s:1.0.0" "services/$s"
  docker push "$REGION-docker.pkg.dev/$PROJECT_ID/ecommerce/$s:1.0.0"
done

# 3. Mensajería: tema, suscripción con DLQ (5 intentos)
gcloud pubsub topics describe pedido-creado >/dev/null 2>&1 || gcloud pubsub topics create pedido-creado
gcloud pubsub topics describe pedido-creado-dlq >/dev/null 2>&1 || gcloud pubsub topics create pedido-creado-dlq
gcloud pubsub subscriptions describe pedido-creado-dlq-sub >/dev/null 2>&1 ||   gcloud pubsub subscriptions create pedido-creado-dlq-sub --topic=pedido-creado-dlq
gcloud pubsub subscriptions describe pedido-creado-notif >/dev/null 2>&1 ||   gcloud pubsub subscriptions create pedido-creado-notif --topic=pedido-creado     --ack-deadline=30 --dead-letter-topic=pedido-creado-dlq --max-delivery-attempts=5     --min-retry-delay=10s --max-retry-delay=300s

PS_AGENT="service-$PROJECT_NUMBER@gcp-sa-pubsub.iam.gserviceaccount.com"
gcloud pubsub topics add-iam-policy-binding pedido-creado-dlq   --member="serviceAccount:$PS_AGENT" --role=roles/pubsub.publisher >/dev/null
gcloud pubsub subscriptions add-iam-policy-binding pedido-creado-notif   --member="serviceAccount:$PS_AGENT" --role=roles/pubsub.subscriber >/dev/null

# 4. Identidades de carga de trabajo (mínimo privilegio)
gcloud iam service-accounts describe "sa-ordenes@$PROJECT_ID.iam.gserviceaccount.com" >/dev/null 2>&1 ||   gcloud iam service-accounts create sa-ordenes
gcloud iam service-accounts describe "sa-notificaciones@$PROJECT_ID.iam.gserviceaccount.com" >/dev/null 2>&1 ||   gcloud iam service-accounts create sa-notificaciones

gcloud pubsub topics add-iam-policy-binding pedido-creado   --member="serviceAccount:sa-ordenes@$PROJECT_ID.iam.gserviceaccount.com" --role=roles/pubsub.publisher >/dev/null
gcloud pubsub subscriptions add-iam-policy-binding pedido-creado-notif   --member="serviceAccount:sa-notificaciones@$PROJECT_ID.iam.gserviceaccount.com" --role=roles/pubsub.subscriber >/dev/null
gcloud iam service-accounts add-iam-policy-binding "sa-ordenes@$PROJECT_ID.iam.gserviceaccount.com"   --role=roles/iam.workloadIdentityUser --member="serviceAccount:$PROJECT_ID.svc.id.goog[ecommerce/ksa-ordenes]" >/dev/null
gcloud iam service-accounts add-iam-policy-binding "sa-notificaciones@$PROJECT_ID.iam.gserviceaccount.com"   --role=roles/iam.workloadIdentityUser --member="serviceAccount:$PROJECT_ID.svc.id.goog[ecommerce/ksa-notificaciones]" >/dev/null

# 5. Borde: IP global y política Cloud Armor con límite de tasa
gcloud compute addresses describe ip-ecommerce --global >/dev/null 2>&1 ||   gcloud compute addresses create ip-ecommerce --global
gcloud compute security-policies describe pol-ecommerce >/dev/null 2>&1 ||   gcloud compute security-policies create pol-ecommerce
gcloud compute security-policies rules describe 1000 --security-policy=pol-ecommerce >/dev/null 2>&1 ||   gcloud compute security-policies rules create 1000 --security-policy=pol-ecommerce     --action=throttle --rate-limit-threshold-count=300 --rate-limit-threshold-interval-sec=60     --conform-action=allow --exceed-action=deny-429 --enforce-on-key=IP --src-ip-ranges="*"

# 6. Manifiestos (namespace, configuración, secretos desde Secret Manager, cargas, ingress)
DB_HOST=$(gcloud sql instances describe sql-ecommerce --format='value(ipAddresses[0].ipAddress)')
REDIS_HOST=$(gcloud redis instances describe redis-carrito --region="$REGION" --format='value(host)')

OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT
cp k8s/*.yaml "$OUT"/
sed -i "s/__PROJECT_ID__/$PROJECT_ID/g; s/__DB_HOST__/$DB_HOST/g; s/__REDIS_HOST__/$REDIS_HOST/g; s/tienda\.DOMINIO\.pe/$DOMINIO/g" "$OUT"/*.yaml

kubectl apply -f "$OUT"/00-namespace.yaml
kubectl apply -f "$OUT"/01-configmap.yaml -f "$OUT"/10-serviceaccounts.yaml
kubectl -n ecommerce create secret generic db-credentials   --from-literal=DB_USER="$(gcloud secrets versions access latest --secret=db-user)"   --from-literal=DB_PASSWORD="$(gcloud secrets versions access latest --secret=db-password)"   --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f "$OUT"/20-frontend.yaml -f "$OUT"/21-api-catalogo.yaml -f "$OUT"/22-api-carrito.yaml   -f "$OUT"/23-api-ordenes.yaml -f "$OUT"/24-api-pagos.yaml -f "$OUT"/25-worker-notificaciones.yaml
kubectl apply -f "$OUT"/30-ingress.yaml -f "$OUT"/40-networkpolicies.yaml -f monitoring/podmonitoring.yaml

for dep in frontend api-catalogo api-carrito api-ordenes api-pagos worker-notificaciones; do
  kubectl -n ecommerce rollout status "deployment/$dep" --timeout=180s
done

kubectl -n ecommerce get all,ingress,hpa
