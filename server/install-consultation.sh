#!/usr/bin/env bash
set -euo pipefail
repo=/opt/voidacoustics-deploy-20261020
test -s /etc/void-consultation.env
test -x /usr/bin/node
install -d -m 755 /opt/void-consultation
install -m 644 "$repo/server/consultation.mjs" /opt/void-consultation/consultation.mjs
install -m 644 "$repo/server/void-consultation.service" /etc/systemd/system/void-consultation.service
install -d -m 755 /www/server/panel/vhost/nginx/extension/voidacoustic.ir
install -m 644 "$repo/server/nginx-consultation.conf" /www/server/panel/vhost/nginx/extension/voidacoustic.ir/consultation.conf
install -m 644 "$repo/server/seo-canonical.conf" /www/server/panel/vhost/nginx/extension/voidacoustic.ir/seo-canonical.conf
chmod 600 /etc/void-consultation.env
/www/server/nginx/sbin/nginx -t
systemctl daemon-reload
systemctl enable --now void-consultation
systemctl restart void-consultation
/www/server/nginx/sbin/nginx -s reload
curl --retry 5 --retry-connrefused --retry-delay 1 --fail --silent --show-error http://127.0.0.1:3108/health
