#!/usr/bin/env bash
# ============================================================
# SYNAPSE — Let's Encrypt SSL Setup
# ============================================================
# Usage: sudo bash scripts/setup-ssl.sh synapse.example.com
# ============================================================

set -euo pipefail

DOMAIN="${1:?Usage: setup-ssl.sh <domain>}"
EMAIL="${2:-admin@${DOMAIN}}"
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "============================================"
echo "  SSL Setup for: ${DOMAIN}"
echo "============================================"

cd "$APP_DIR"

# --------------------------------------------------------
# 1. Start Nginx in HTTP-only mode first (for ACME challenge)
# --------------------------------------------------------
echo "🔧 Creating temporary HTTP-only Nginx config..."

# Backup the production config
cp nginx/conf.d/default.conf nginx/conf.d/default.conf.bak

# Temporary HTTP-only config for certificate issuance
cat > nginx/conf.d/default.conf << TMPEOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN};

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
        allow all;
    }

    location / {
        return 200 'Synapse — SSL setup in progress...';
        add_header Content-Type text/plain;
    }
}
TMPEOF

# Start only Nginx (skip app dependency for now)
docker compose up -d nginx || docker run -d \
  --name synapse-nginx-tmp \
  -p 80:80 \
  -v "$(pwd)/nginx/nginx.conf:/etc/nginx/nginx.conf:ro" \
  -v "$(pwd)/nginx/conf.d:/etc/nginx/conf.d:ro" \
  nginx:1.27-alpine

sleep 3

# --------------------------------------------------------
# 2. Obtain Certificate
# --------------------------------------------------------
echo "📜 Requesting Let's Encrypt certificate..."

docker compose run --rm certbot certonly \
  --webroot \
  --webroot-path=/var/www/certbot \
  --email "$EMAIL" \
  --agree-tos \
  --no-eff-email \
  --force-renewal \
  -d "$DOMAIN"

# --------------------------------------------------------
# 3. Restore production Nginx config
# --------------------------------------------------------
echo "🔄 Restoring production Nginx configuration..."
mv nginx/conf.d/default.conf.bak nginx/conf.d/default.conf

# Update the domain in the config
sed -i "s/synapse.example.com/${DOMAIN}/g" nginx/conf.d/default.conf

# --------------------------------------------------------
# 4. Restart Nginx with SSL
# --------------------------------------------------------
echo "🔄 Restarting Nginx with SSL..."
docker compose restart nginx || docker restart synapse-nginx-tmp

# --------------------------------------------------------
# 5. Setup auto-renewal cron
# --------------------------------------------------------
echo "⏰ Setting up certificate auto-renewal..."
CRON_CMD="0 3 */60 * * cd ${APP_DIR} && docker compose run --rm certbot renew --quiet && docker compose exec nginx nginx -s reload"

# Add to crontab if not already present
(crontab -l 2>/dev/null | grep -v "certbot renew" ; echo "$CRON_CMD") | crontab -

echo ""
echo "============================================"
echo "  ✅ SSL Setup Complete!"
echo "============================================"
echo ""
echo "  Domain:   https://${DOMAIN}"
echo "  Cert dir:  /etc/letsencrypt/live/${DOMAIN}/"
echo "  Renewal:   Automatic via cron (every 60 days at 3 AM)"
echo ""
