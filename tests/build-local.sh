#!/bin/sh
# Gera uma cópia de teste em /tmp/tex-build/public, com base mundial reduzida
# e o Supabase apontando para o servidor simulado (tests/mock-supabase.mjs).
set -e
REPO=$(cd "$(dirname "$0")/.." && pwd)
rm -rf /tmp/tex-build && mkdir -p /tmp/tex-build && cp -r "$REPO/dist" "$REPO/migration" "$REPO/vercel.json" /tmp/tex-build/
cd /tmp/tex-build
if [ ! -f migration/world-data.js.gz ]; then
  cat > /tmp/world-data-stub.js <<'EOF'
var worldData={regions:{BR:['Brasil','pt','BRL'],PT:['Portugal','pt','EUR'],JP:['Japão','ja','JPY'],US:['Estados Unidos','en','USD']},
places:[['3451190','Rio de Janeiro','BR',-22.9068,-43.1729,'America/Sao_Paulo'],['6323121','Florianópolis','BR',-27.5954,-48.548,'America/Sao_Paulo'],['1850147','Tokyo','JP',35.6895,139.6917,'Asia/Tokyo'],['2267057','Lisbon','PT',38.7167,-9.1333,'Europe/Lisbon'],['3448439','São Paulo','BR',-23.5475,-46.6361,'America/Sao_Paulo']],
airports:[['GIG','Rio de Janeiro','Galeão','BR',-22.81,-43.25,1],['SDU','Rio de Janeiro','Santos Dumont','BR',-22.91,-43.16,1],['FLN','Florianópolis','Hercílio Luz','BR',-27.67,-48.55,1],['HND','Tokyo','Haneda','JP',35.55,139.78,1],['NRT','Tokyo','Narita','JP',35.77,140.39,1]]};
EOF
  gzip -c /tmp/world-data-stub.js > migration/world-data.js.gz
fi
SUPABASE_URL=https://teste.supabase.co SUPABASE_PUBLISHABLE_KEY=sb_publishable_teste node migration/build.mjs
PORT=${PORT:-8790}
LOGIN=${LOGIN:-false}
echo "const supabaseConfig={\"url\":\"http://localhost:$PORT\",\"key\":\"sb_publishable_teste\",\"loginRequired\":$LOGIN};" > public/config.js
echo "build de teste em /tmp/tex-build/public"
