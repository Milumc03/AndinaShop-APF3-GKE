#!/usr/bin/env bash
# Infraestructura base (APF2/APF3): VPC, subredes, NAT, firewall, Cloud SQL, Redis, bucket y secretos.
# Idempotente: omite recursos ya existentes para permitir re-ejecuciones seguras.
set -euo pipefail
PROJECT_ID="${PROJECT_ID:?definir PROJECT_ID}"
DB_PASSWORD="${DB_PASSWORD:?definir DB_PASSWORD}"
REGION="${REGION:-southamerica-west1}"

gcloud config set project "$PROJECT_ID"
BILLING=$(gcloud billing projects describe "$PROJECT_ID" --format='value(billingEnabled)' 2>/dev/null || echo "False")
if [ "$BILLING" != "True" ]; then
  echo "ERROR: El proyecto $PROJECT_ID no tiene facturación activa (billingEnabled=$BILLING)." >&2
  exit 1
fi

gcloud services enable compute.googleapis.com container.googleapis.com sqladmin.googleapis.com redis.googleapis.com   servicenetworking.googleapis.com pubsub.googleapis.com secretmanager.googleapis.com artifactregistry.googleapis.com monitoring.googleapis.com

gcloud compute networks describe vpc-ecommerce >/dev/null 2>&1 ||   gcloud compute networks create vpc-ecommerce --subnet-mode=custom

gcloud compute networks subnets describe subnet-public --region="$REGION" >/dev/null 2>&1 ||   gcloud compute networks subnets create subnet-public --network=vpc-ecommerce --region="$REGION" --range=10.0.1.0/24

gcloud compute networks subnets describe subnet-app --region="$REGION" >/dev/null 2>&1 ||   gcloud compute networks subnets create subnet-app --network=vpc-ecommerce --region="$REGION" --range=10.0.11.0/24     --secondary-range=pods=10.4.0.0/14,services=10.8.0.0/20 --enable-private-ip-google-access

gcloud compute networks subnets describe subnet-db --region="$REGION" >/dev/null 2>&1 ||   gcloud compute networks subnets create subnet-db --network=vpc-ecommerce --region="$REGION" --range=10.0.21.0/24

gcloud compute routers describe cr-ecommerce --region="$REGION" >/dev/null 2>&1 ||   gcloud compute routers create cr-ecommerce --network=vpc-ecommerce --region="$REGION"

gcloud compute routers nats describe nat-ecommerce --router=cr-ecommerce --region="$REGION" >/dev/null 2>&1 ||   gcloud compute routers nats create nat-ecommerce --router=cr-ecommerce --region="$REGION"     --auto-allocate-nat-external-ips --nat-custom-subnet-ip-ranges=subnet-app:ALL

gcloud compute firewall-rules describe fw-allow-health-checks >/dev/null 2>&1 ||   gcloud compute firewall-rules create fw-allow-health-checks --network=vpc-ecommerce --allow=tcp:8080     --source-ranges=130.211.0.0/22,35.191.0.0/16

gcloud compute firewall-rules describe fw-allow-iap-admin >/dev/null 2>&1 ||   gcloud compute firewall-rules create fw-allow-iap-admin --network=vpc-ecommerce --allow=tcp:22 --source-ranges=35.235.240.0/20

gcloud compute addresses describe rango-servicios --global >/dev/null 2>&1 ||   gcloud compute addresses create rango-servicios --global --purpose=VPC_PEERING --addresses=10.20.0.0 --prefix-length=16 --network=vpc-ecommerce

gcloud services vpc-peerings connect --service=servicenetworking.googleapis.com --ranges=rango-servicios --network=vpc-ecommerce || true

gcloud sql instances describe sql-ecommerce >/dev/null 2>&1 ||   gcloud sql instances create sql-ecommerce --database-version=POSTGRES_16 --edition=enterprise --tier=db-custom-2-7680     --region="$REGION" --availability-type=REGIONAL --network=vpc-ecommerce --no-assign-ip     --backup-start-time=03:00 --enable-point-in-time-recovery

gcloud sql databases describe catalogo --instance=sql-ecommerce >/dev/null 2>&1 ||   gcloud sql databases create catalogo --instance=sql-ecommerce

gcloud sql databases describe ordenes --instance=sql-ecommerce >/dev/null 2>&1 ||   gcloud sql databases create ordenes --instance=sql-ecommerce

gcloud sql users create app --instance=sql-ecommerce --password="$DB_PASSWORD" 2>/dev/null ||   gcloud sql users set-password app --instance=sql-ecommerce --password="$DB_PASSWORD"

gcloud redis instances describe redis-carrito --region="$REGION" >/dev/null 2>&1 ||   gcloud redis instances create redis-carrito --size=1 --region="$REGION" --tier=basic     --network=vpc-ecommerce --connect-mode=private-service-access --reserved-ip-range=rango-servicios

gcloud storage buckets describe "gs://bkt-ecommerce-media-$PROJECT_ID" >/dev/null 2>&1 ||   gcloud storage buckets create "gs://bkt-ecommerce-media-$PROJECT_ID" --location="$REGION" --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets update "gs://bkt-ecommerce-media-$PROJECT_ID" --versioning

gcloud secrets describe db-user >/dev/null 2>&1 || gcloud secrets create db-user --replication-policy="automatic"
printf 'app' | gcloud secrets versions add db-user --data-file=-

gcloud secrets describe db-password >/dev/null 2>&1 || gcloud secrets create db-password --replication-policy="automatic"
printf '%s' "$DB_PASSWORD" | gcloud secrets versions add db-password --data-file=-

echo "Infraestructura base lista en $PROJECT_ID ($REGION)."
