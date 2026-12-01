#!/usr/bin/env bash
# The API, the worker and their Postgres on one fresh Ubuntu 24.04 server (AWS Lightsail, 4 GB),
# behind Caddy for HTTPS: Docker, a swap file for the image builds, this repository, a new
# database password and certificate key (written to .env, never shown), then the containers.
#
# On the server (Lightsail's browser SSH works), or as the instance's launch script:
#   curl -fsSL https://raw.githubusercontent.com/FahadRamxan/Afterlife---Kiroween-Hackathon/main/deploy/server/setup.sh | sudo bash
# Run it again to deploy the newest main. Optional, on any run:
#   WEB_ORIGINS=https://afterlife.vercel.app,https://afterlife.matrix-ae.com   the website's addresses
#   API_HOST=api.afterlife.matrix-ae.com    a name pointing at this server (default: <ip>.sslip.io,
#                                           worked out again on every run, so a new static IP is used)
#   WAIT=1   wait for /health to answer before finishing
set -euo pipefail

REPO="${REPO:-https://github.com/FahadRamxan/Afterlife---Kiroween-Hackathon.git}"
BRANCH="${BRANCH:-main}"
DIR=/opt/afterlife

if ! command -v docker >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y docker.io docker-compose-v2 docker-buildx git openssl curl
  systemctl enable --now docker
fi
# Compose builds through buildx (BuildKit); without it Docker falls back to its legacy builder.
if ! docker buildx version >/dev/null 2>&1; then apt-get install -y docker-buildx; fi

# Building the worker image (Chromium, ClamAV) can need more than the server's memory: 2 GB swap.
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi

if [ -d "$DIR/.git" ]; then
  git -C "$DIR" fetch -q origin "$BRANCH"
  git -C "$DIR" checkout -q "$BRANCH"
  git -C "$DIR" reset -q --hard "origin/$BRANCH"
else
  git clone -q --branch "$BRANCH" "$REPO" "$DIR"
fi
cd "$DIR/deploy/server"

hex() { od -An -tx1 | tr -d ' \n'; }
set_env() {
  if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else echo "$1=$2" >>.env; fi
}

if [ ! -f .env ]; then
  umask 077
  db_password="$(openssl rand -hex 24)"
  key="$(mktemp)"
  openssl genpkey -algorithm ed25519 -out "$key" 2>/dev/null
  # The last 32 bytes of the DER forms: the Ed25519 secret seed, and the public key.
  signing="$(openssl pkey -in "$key" -outform DER | tail -c 32 | hex)"
  public="$(openssl pkey -in "$key" -pubout -outform DER | tail -c 32 | hex)"
  rm -f "$key"
  cat >.env <<EOF
API_HOST=
API_HOST_AUTO=1
WEB_ORIGINS=http://localhost:3000
DB_PASSWORD=$db_password
DATABASE_URL=postgres://afterlife:$db_password@db:5432/afterlife
CERT_PUBLIC_KEY=$public
CERT_SIGNING_KEY=$signing
LIVE_RAISES=on
LLM_PROVIDER=none
ANTHROPIC_API_KEY=
LOG_LEVEL=info
EOF
  chmod 600 .env
  echo "Wrote .env with a new database password and certificate key (not shown)."
fi

if [ -n "${WEB_ORIGINS:-}" ]; then set_env WEB_ORIGINS "$WEB_ORIGINS"; fi
if [ -n "${API_HOST:-}" ]; then
  set_env API_HOST "$API_HOST"
  set_env API_HOST_AUTO 0
elif grep -q '^API_HOST_AUTO=1' .env; then
  ip="$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]')"
  set_env API_HOST "${ip//./-}.sslip.io"
fi
host="$(grep '^API_HOST=' .env | cut -d= -f2-)"

docker compose up -d --build --remove-orphans
docker compose ps

if [ "${WAIT:-0}" = 1 ]; then
  for _ in $(seq 1 60); do
    if curl -fsS "https://$host/health" >/dev/null 2>&1; then break; fi
    sleep 5
  done
fi
echo "API: https://$host  (health: https://$host/health)"
echo "Website origins allowed: $(grep '^WEB_ORIGINS=' .env | cut -d= -f2-)"
echo "Certificate public key: $(grep '^CERT_PUBLIC_KEY=' .env | cut -d= -f2-)"
