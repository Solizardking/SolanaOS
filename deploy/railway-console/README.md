# Host SolanaOS on Railway

The Railway console profile uses the existing React web frontend and Go web
backend from `Dockerfile.fly`. The UI and its API share an origin. This is
separate from the root Railway config, which starts the daemon, not the web app.

## Services and access

| Surface | Deployment | Access |
| --- | --- | --- |
| Web console, setup, control API | Root context + `/deploy/railway-console/railway.json` | Private operator service; one isolated instance and access boundary per operator or trusted team |
| LEAN Agent and Skills catalog | `/integrations/lean-preview`, `/health` | Public read-only; certified admission stays fail-closed |
| Seeker, Souls and community skill discovery | Existing separate NanoHub deployment | Public browsing; preserve its existing publishing authentication |
| Telegram, Discord, hardware and autonomous daemon | Existing per-operator runtime | Private and opt-in; do not share a signer or bot session across customers |
| Agent Wallet, hosted prover and other credentialed services | Separate services | Private; no routes or keys forwarded by the public catalog |

A shared password authorizes the entire console; it is **not tenant isolation**.
Do not publish one operator console as a multi-tenant product or connect a funded
wallet to this launch profile. No certification, trading, provider access or
mainnet execution is implied by a healthy HTTP endpoint.

## Private console setup

1. Connect this repository to a **new private service**. Set root to the
   repository root and the Railway config file path to
   `/deploy/railway-console/railway.json`. Leave Start Command unset so the
   image entrypoint runs. Do not change the daemon service.
2. Attach a private volume at `/data`. Run a single replica with this volume;
   keep private operator state out of the public catalog.
3. Set `GATEWAY_AUTH_MODE=password` and provide a unique
   `GATEWAY_AUTH_PASSWORD` in Railway's secret settings. On Railway the image
   enforces password auth, disables wallet routes, and leaves both the daemon
   and native gateway stopped. It listens on Railway's injected `PORT` (default
   18800). Point any approved access proxy at that port, not 18790.
4. Deploy in staging from the reviewed revision. Keep Railway public domains
   disabled for the console unless an approved identity-aware access boundary
   is in place. Connect optional providers only after authenticating and
   confirming their credential scope; the first smoke check needs no keys.

## Acceptance

- `/health` serves the web process; anonymous `/api/control/status` is 401.
- Sign in through the gateway and open `/app/`; HTML and assets load from
  the same origin as the authenticated status API.
- A missing password prevents startup. A wrong password does not authorize API
  calls. Even with a valid session, `/api/wallet` is 404 in this profile.
- Check public catalog health and both catalog views separately. Ensure the
  certified view does not admit unverified entries.
- Only promote after checking real public links, private access rules, volume
  persistence, and optional integration readiness independently. Roll back to a
  prior image without replacing the volume if the web smoke fails.

The hosted-console CI workflow builds the existing image and checks its HTTP
boundary. Live provider credentials, public DNS, tenant isolation, and
production availability are separate release gates.
