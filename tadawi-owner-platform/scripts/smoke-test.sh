#!/usr/bin/env bash
set -euo pipefail
API="${API_URL:-http://localhost:3780}"

echo "=== Login ==="
LOGIN=$(curl -sf -X POST "$API/api/v1/auth/login" -H 'Content-Type: application/json' \
  -d '{"username":"demo.owner","password":"demo-owner-dev-only"}')
TOKEN=$(node -pe "JSON.parse(process.argv[1]).data.accessToken" "$LOGIN")
ORG=$(node -pe "JSON.parse(process.argv[1]).meta.organizationId" "$LOGIN")
echo "Org: $ORG"

echo "=== Dashboard ==="
curl -sf -H "Authorization: Bearer $TOKEN" "$API/api/v1/dashboard" | node -pe "
  const j=JSON.parse(require('fs').readFileSync(0));
  if(!j.ok) process.exit(1);
  console.log('revenue', j.data.revenue);
"

echo "=== Publisher ==="
curl -sf -X POST "$API/api/v1/publisher/snapshot" \
  -H 'Content-Type: application/json' \
  -H 'x-publisher-key: demo-publisher-key-change-in-production' \
  -d '{"reportType":"daily_summary","branchId":"BR-MAIN","businessDate":"2026-08-18","payload":{"revenue":5000,"expenses":200,"netRevenue":4800,"casesCount":5}}'

echo "=== Logout ==="
curl -sf -X POST -H "Authorization: Bearer $TOKEN" "$API/api/v1/auth/logout"

echo "PASS: real cloud journey"
