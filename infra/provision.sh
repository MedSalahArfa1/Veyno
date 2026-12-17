#!/usr/bin/env bash
# Idempotent Ubuntu 24.04 provisioning script for Veyno (Phase 2).
# Works automatically via `vagrant up` or manually via `sudo bash infra/provision.sh`.

set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run this script as root (e.g. sudo bash infra/provision.sh)." >&2
  exit 1
fi

if id -u vagrant >/dev/null 2>&1; then
  TARGET_USER="vagrant"
elif [ -n "${SUDO_USER:-}" ]; then
  TARGET_USER="${SUDO_USER}"
else
  TARGET_USER="root"
fi

echo "==> [1/5] Ensuring swap space (2 GB) for container builds..."
if ! swapon --show | grep -q '/swapfile'; then
  if [ ! -f /swapfile ]; then
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
  fi
  swapon /swapfile
  if ! grep -q '^/swapfile ' /etc/fstab; then
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
fi

echo "==> [2/5] Installing base system packages..."
apt-get update -y
apt-get install -y ca-certificates curl gnupg ufw git

echo "==> [3/5] Installing Docker Engine & Docker Compose plugin..."
if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  if [ ! -f /etc/apt/keyrings/docker.asc ]; then
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
  fi

  # shellcheck disable=SC1091
  . /etc/os-release
  ARCH="$(dpkg --print-architecture)"
  REPO_LINE="deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable"
  echo "${REPO_LINE}" > /etc/apt/sources.list.d/docker.list

  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi

systemctl enable --now docker
if [ "${TARGET_USER}" != "root" ]; then
  usermod -aG docker "${TARGET_USER}"
fi

echo "==> [4/5] Configuring UFW firewall (SSH 22 + HTTP 80 only)..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment "SSH"
ufw allow 80/tcp comment "Veyno HTTP reverse proxy"
ufw --force enable

echo "==> [5/5] Provisioning complete."
docker --version
docker compose version
ufw status

cat <<'EOF'

Next steps inside the VM:
  cd /opt/veyno
  cp .env.example .env      # then set POSTGRES_PASSWORD and SECRET_KEY
  docker compose up -d
  docker compose exec backend python -m app.scripts.seed

Then open http://192.168.56.10 (or http://localhost:8080) from your host browser.
EOF
