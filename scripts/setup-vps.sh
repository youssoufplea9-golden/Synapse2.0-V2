#!/usr/bin/env bash
# ============================================================
# SYNAPSE — VPS Initial Setup Script
# ============================================================
# Run this ONCE on a fresh VPS (Ubuntu 22.04+) to set up:
#   - Docker & Docker Compose
#   - Firewall (UFW)
#   - Fail2Ban
#   - Non-root deploy user
#   - SSH hardening
#   - Application directory
#
# Usage: curl -sSL <url> | sudo bash
# ============================================================

set -euo pipefail

DEPLOY_USER="synapse"
APP_DIR="/opt/synapse"
DOMAIN="${1:-synapse.example.com}"

echo "============================================"
echo "  Synapse VPS Setup — $(date -u)"
echo "============================================"

# --------------------------------------------------------
# 1. System Updates
# --------------------------------------------------------
echo "📦 Updating system packages..."
apt-get update -y && apt-get upgrade -y
apt-get install -y \
  curl \
  wget \
  git \
  ufw \
  fail2ban \
  unattended-upgrades \
  apt-transport-https \
  ca-certificates \
  gnupg \
  lsb-release \
  jq

# --------------------------------------------------------
# 2. Docker Installation
# --------------------------------------------------------
echo "🐳 Installing Docker..."
if ! command -v docker &>/dev/null; then
  curl -fsSL https://get.docker.com | sh
  systemctl enable docker
  systemctl start docker
fi

# Install Docker Compose plugin (v2)
echo "🔧 Ensuring Docker Compose plugin..."
apt-get install -y docker-compose-plugin 2>/dev/null || true

# --------------------------------------------------------
# 3. Create Deploy User
# --------------------------------------------------------
echo "👤 Creating deploy user: ${DEPLOY_USER}..."
if ! id "$DEPLOY_USER" &>/dev/null; then
  useradd -m -s /bin/bash -G docker "$DEPLOY_USER"
  echo "${DEPLOY_USER} ALL=(ALL) NOPASSWD:ALL" > "/etc/sudoers.d/${DEPLOY_USER}"
fi

# --------------------------------------------------------
# 4. Application Directory
# --------------------------------------------------------
echo "📁 Setting up application directory..."
mkdir -p "$APP_DIR"
chown -R "${DEPLOY_USER}:${DEPLOY_USER}" "$APP_DIR"

# --------------------------------------------------------
# 5. Firewall (UFW)
# --------------------------------------------------------
echo "🔥 Configuring firewall..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp     # SSH
ufw allow 80/tcp     # HTTP (for ACME + redirect)
ufw allow 443/tcp    # HTTPS
ufw --force enable

# --------------------------------------------------------
# 6. Fail2Ban
# --------------------------------------------------------
echo "🛡️  Configuring Fail2Ban..."
cat > /etc/fail2ban/jail.local << 'EOF'
[DEFAULT]
bantime  = 3600
findtime = 600
maxretry = 5

[sshd]
enabled = true
port    = 22
logpath = /var/log/auth.log

[nginx-http-auth]
enabled  = true
port     = http,https
logpath  = /var/log/nginx/error.log

[nginx-limit-req]
enabled  = true
port     = http,https
logpath  = /var/log/nginx/error.log
maxretry = 10
EOF

systemctl enable fail2ban
systemctl restart fail2ban

# --------------------------------------------------------
# 7. SSH Hardening
# --------------------------------------------------------
echo "🔐 Hardening SSH..."
sed -i 's/#PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config
sed -i 's/PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config
sed -i 's/#PermitRootLogin yes/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
sed -i 's/PermitRootLogin yes/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
systemctl reload sshd

# --------------------------------------------------------
# 8. Automatic Security Updates
# --------------------------------------------------------
echo "🔄 Enabling automatic security updates..."
cat > /etc/apt/apt.conf.d/20auto-upgrades << 'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF

# --------------------------------------------------------
# 9. Swap (for small VPS instances)
# --------------------------------------------------------
if [ ! -f /swapfile ]; then
  echo "💾 Creating 2GB swap file..."
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl vm.swappiness=10
  echo 'vm.swappiness=10' >> /etc/sysctl.conf
fi

# --------------------------------------------------------
# 10. Log Rotation for Docker
# --------------------------------------------------------
cat > /etc/docker/daemon.json << 'EOF'
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  },
  "storage-driver": "overlay2"
}
EOF
systemctl restart docker

echo ""
echo "============================================"
echo "  ✅ VPS Setup Complete!"
echo "============================================"
echo ""
echo "Next steps:"
echo "  1. Copy your SSH public key to: /home/${DEPLOY_USER}/.ssh/authorized_keys"
echo "  2. Clone the repo:  cd ${APP_DIR} && git clone <repo-url> ."
echo "  3. Copy .env:       cp .env.example .env && nano .env"
echo "  4. Run SSL setup:   bash scripts/setup-ssl.sh ${DOMAIN}"
echo "  5. Start services:  docker compose up -d"
echo ""
