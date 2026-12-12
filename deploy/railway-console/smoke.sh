#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
image=solanaos-console-smoke
docker build -f Dockerfile.fly -t "$image" .
if docker run --rm -e SOLANAOS_HOSTED_CONSOLE=true "$image"; then
  echo "Console accepted a missing password" >&2
  exit 1
fi
# An ephemeral fixture for this local container only. No provider credentials.
export GATEWAY_AUTH_PASSWORD
GATEWAY_AUTH_PASSWORD=$(openssl rand -hex 24)
cid=$(docker run -d --rm -p 127.0.0.1::18800 \
  -e SOLANAOS_HOSTED_CONSOLE=true -e GATEWAY_AUTH_PASSWORD "$image")
trap 'docker rm -f "$cid" >/dev/null 2>&1 || true' EXIT
addr=$(docker port "$cid" 18800/tcp)
url="http://$addr"
curl --silent --show-error --fail --retry 20 --retry-delay 1 \
  --retry-connrefused --max-time 3 "$url/health" | grep -q solanaos-web
test "$(curl -sS -o /dev/null -w '%{http_code}' "$url/api/control/status")" = 401
test "$(curl -sS -o /dev/null -w '%{http_code}' -H 'Authorization: Bearer not-the-password' "$url/api/control/status")" = 401
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"; docker rm -f "$cid" >/dev/null 2>&1 || true' EXIT
# Use the same login endpoint and cookie as the browser.
test "$(printf 'secret=%s&redirect_to=%%2Fapp%%2F' "$GATEWAY_AUTH_PASSWORD" |
  curl -sS -o /dev/null -w '%{http_code}' -c "$scratch/cookies" \
    -H 'Content-Type: application/x-www-form-urlencoded' --data-binary @- "$url/__gateway_auth/login")" = 302
curl -fsS -b "$scratch/cookies" "$url/api/control/status" > "$scratch/status.json"
test "$(curl -sS -b "$scratch/cookies" -o /dev/null -w '%{http_code}' "$url/api/wallet")" = 404
node -e 'JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"))' "$scratch/status.json"
curl -fsS -b "$scratch/cookies" "$url/app/" > "$scratch/app.html"
asset=$(node -e 'const s=require("node:fs").readFileSync(process.argv[1],"utf8"); const m=s.match(/src="(\/assets\/[^"]+\.js)"/); if (!m) process.exit(1); console.log(m[1]);' "$scratch/app.html")
curl -fsS -b "$scratch/cookies" -D "$scratch/headers" -o "$scratch/asset.js" "$url$asset"
grep -Eiq '^Content-Type: (text|application)/javascript' "$scratch/headers"
test -s "$scratch/asset.js"
