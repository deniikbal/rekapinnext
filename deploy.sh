#!/bin/bash
# ============================================================
#  Deploy Rekapin: sinkron dari GitHub lalu build & restart
#  Cara pakai:  bash deploy.sh
#  (Dijalankan di VPS, setelah Pak Deni push dari PC)
# ============================================================
set -e
cd /var/www/rekapin

echo "▶️ 1/4 Mengambil kode terbaru dari GitHub..."
git pull --ff-only origin master

echo "▶️ 2/4 Install dependencies..."
pnpm install

echo "▶️ 3/4 Build aplikasi..."
pnpm run build

echo "▶️ 4/4 Restart aplikasi..."
pm2 startOrReload /var/www/rekapin/ecosystem.config.cjs

echo "✅ Deploy selesai! Cek: https://rekapin.sman1bantarujeg.sch.id"
