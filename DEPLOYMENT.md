# CareerAI deployment runbook

## Render configuration

- Use a paid Render Node Web Service for Gmail SMTP. Free web services block the SMTP ports used by the existing Nodemailer transport. Render blocks port 25 on every plan. [Render SMTP rules](https://render.com/articles/can-i-send-email-over-smtp-from-render)
- Keep the service root at the repository root so Express can serve both frontend and backend. Build with `npm ci --prefix backend` and start with `npm start --prefix backend`. Use `/health/ready` as the health check path. On Render, bind to `0.0.0.0` and use the platform's `PORT`. [Render Web Services](https://render.com/docs/web-services)
- `.node-version` pins Node 24.23.0, the latest published Node 24 build in the official distribution index at review time. Remove conflicting platform overrides or set `NODE_VERSION` to the same exact value. Hold deployment until the announced December 2026 security release for Node 24 is published. Then update the pin and repeat the clean install and isolated integration, security, and frontend regression checks on that exact build. [Node 24 distribution index](https://nodejs.org/dist/latest-v24.x/) · [December security announcement](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases) · [Render Node version precedence](https://render.com/docs/node-version)
- Disable automatic deploy while rehearsing this release. Test on separate infrastructure before authorizing any production rollout.

| Variable | Deployment value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Render-injected value |
| `BIND_HOST` | Defaults to `0.0.0.0` in production and `127.0.0.1` locally |
| `MONGO_URI` | Atlas URI for the intended environment, stored as a service secret. Allow the service's outbound addresses and scope the principal to the application database. |
| `JWT_SECRET` | Stable, random signing key of at least 32 bytes. Keep it for a normal forward deployment to preserve existing sessions. Rotate it deliberately when invalidating every token is required. |
| `OTP_SECRET` | Recommended separate high-entropy key for OTP hashing. Falls back to `JWT_SECRET` if unset. Keep stable across replicas. Rotation invalidates outstanding codes and their counters. |
| `OTP_EXPIRY_MINUTES` | Optional whole number from 1 to 30. Default 10. |
| `CORS_ORIGINS` | Optional comma-separated exact origins with scheme and no trailing slash. Set the public HTTPS origin explicitly when using a reverse proxy. |
| `TRUST_PROXY_HOPS` | Enable with `1` only after confirming there is exactly one trusted forwarding hop and clients cannot bypass it. Otherwise IP-based quotas may share the proxy address. |
| `GEMINI_API_KEY` | Environment-specific Gemini secret. Verify access to the configured model on the staging account. |
| `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM` | Gmail SMTP authentication and an authorized sender. Use a staging sender and approved mailbox for a separately authorized delivery test. |

## Database indexes and rollout checks

Confirm these indexes before moving traffic. Startup checks the MongoDB connection and creates the required indexes before opening the HTTP listener. Pre-create them during a maintenance window if collection size or database permissions make startup index creation unsuitable. Startup still requires permissions for the index commands.

| Collection | Index |
|---|---|
| `users` | Unique `{ email: 1 }`. Resolve existing duplicates before building a missing unique index. |
| `careers`, `resumes`, `chats` | `{ userId: 1, _id: -1 }` for ownership-scoped history and latest-report queries |
| `recoveryattempts` | Default unique `_id` and TTL on `{ expiresAt: 1 }` with `expireAfterSeconds: 0`. This also stores login rate buckets. |
| `revokedsessions` | Default unique `_id` and TTL on `{ expiresAt: 1 }` with `expireAfterSeconds: 0`. |

No account or report rewrite is required. Accounts without a session version are treated as version zero, and existing valid tokens without a version work until revoked, expired, or invalidated by a password change. Newly created or reset passwords must meet the new policy. Request new codes for incomplete legacy recovery flows. Keep the revocation and rate-limit collections through a rollback.

Before release, run the integration suite against a dedicated staging database and synthetic accounts. Separately verify Render startup and readiness, Atlas network access, Gemini model access, and SMTP with an approved staging recipient. Confirm same-origin sign-in, rotation and revocation, existing saved reports, uploads and OCR, and cross-account report isolation.

## Rollback

1. Select a previously verified **hardened** release and restore its matching runtime and configuration. Keep the database and additive indexes. Check readiness and repeat the staging smoke tests.
2. If only a release without revocation is available, keep traffic off while rolling back and rotate the JWT signing key before reopening traffic. That forces sign-in and prevents previously revoked or password-invalidated tokens from becoming valid again. Use only a rollback target that retains safe report rendering and protected OTP handling.
3. Preserve backups and confirm database and provider health before resuming traffic. Avoid deleting indexes or restoring an older database snapshot unless a separately reviewed recovery calls for it.
