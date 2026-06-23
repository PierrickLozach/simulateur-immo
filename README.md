# Base SaaS Portal

![Simulateur Immo Screenshot](screenshot.png)

A production-ready, reusable SaaS template featuring a React 19 frontend with server-side rendering, a serverless Node.js backend on AWS, and comprehensive enterprise features including payment processing, GDPR compliance, and more.

## 🏗 Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    CloudFront CDN                        │
├─────────────────────┬───────────────────────────────────┤
│   React 19 SSR      │        API Gateway (REST)         │
│   (Lambda@Edge /    │        /api/v1/*                  │
│    Lambda Container)│                                   │
├─────────────────────┼───────────────────────────────────┤
│                     │    Lambda Functions                │
│   S3 (Static        │    ┌──────────────────────┐       │
│    Assets)          │    │ Auth  │ Users │ Blog  │       │
│                     │    │ Pay   │ Admin │ GDPR  │       │
│                     │    │ Audit │ Features      │       │
│                     │    └──────────┬───────────┘       │
│                     │               │                   │
│                     │    ┌──────────▼───────────┐       │
│                     │    │  Aurora PostgreSQL    │       │
│                     │    │  (Prisma ORM)         │       │
│                     │    └──────────────────────┘       │
├─────────────────────┴───────────────────────────────────┤
│              Amazon Cognito (Auth)                       │
│              S3 (File Storage)                           │
│              SES (Email)                                 │
│              CloudWatch (Logging)                        │
└─────────────────────────────────────────────────────────┘
```

## ✨ Features

### Frontend
- **React 19** with server-side rendering (no Next.js/Remix)
- **MUI Material** design system for authenticated areas
- **TailwindCSS** for the landing page
- **Dark mode** with system/light/dark preferences
- **i18n** support (English + French, easily extensible)
- **WCAG 2.1** accessibility compliance
- **PWA** support with service workers and web manifest
- **Responsive** design across all devices

### Backend
- **Serverless Framework** on AWS Lambda
- **PostgreSQL** via Aurora Serverless with **Prisma** ORM
- **RESTful API** with OpenAPI documentation
- **API versioning** (v1, v2, etc.)
- **OAuth 2.0** authentication with social logins
- **Rate limiting** and SQL injection prevention

### Business Features
- **3 pricing tiers**: Free, Pro, Enterprise
- **Paddle** (preferred) and **Stripe** payment processing
- **Blog** with rich text editor, categories, tags, images
- **Feature flags** with database-stored flags and admin UI
- **Free trial** management with configurable durations
- **User onboarding** flow
- **Feedback collection** system
- **Zendesk** chat integration (configurable)
- **Audit trails** for user and admin actions

### Security & Compliance
- **Amazon Cognito** authentication with MFA
- **GDPR** compliance (right to be forgotten, data portability)
- **Privacy Policy** and **Terms of Use** integration
- **SQL injection** prevention (Prisma parameterized queries)
- **CORS**, **CSRF**, **XSS** protection

### DevOps
- **GitHub Actions** CI/CD pipeline
- **serverless-offline** for local development
- **Multi-stage** deployment (dev, staging, production)
- **Infrastructure as Code** via Serverless Framework
- **Docker** support for local development

## 🚀 Quick Start

### Prerequisites
- Node.js >= 20.x
- npm >= 10.x
- PostgreSQL 15+ (local or Docker)
- AWS CLI configured
- Serverless Framework CLI: `npm i -g serverless`

### Setup

```bash
# Clone the repository
git clone <your-repo-url>
cd SaaS2

# Copy environment variables
cp .env.example .env
# Edit .env with your configuration
# Required local DB URL:
# DATABASE_URL=postgresql://postgres:postgres@localhost:55432/saas_portal?schema=public

# Optional: start infra manually (if not using npm run dev)
docker compose up -d postgres redis

# Install dependencies and generate Prisma client
npm install
npm run db:generate

# Start frontend + backend (and auto-start docker postgres+redis)
npm run dev
```

Frontend: http://localhost:3000
Backend API: http://localhost:3001

Notes:
- `npm run dev` launches both frontend and backend automatically.
- `npm run dev` also launches a dedicated docs frontend at `http://localhost:3003`.
- `npm run dev` starts local Docker infra (`postgres`, `redis`) before app processes.
- `npm run dev` now auto-runs Prisma migrations and seed before launching the app.
- Frontend dev uses Webpack Fast Refresh (component-level HMR) at `http://localhost:3000`.
- For SSR-specific local debugging, run `cd frontend && npm run dev:ssr` (SSR server + watched client build).
- Interrupting `npm run dev` (`Ctrl+C`) now also stops `postgres` and `redis` to avoid local resource usage.
- PostgreSQL data is persisted in Docker volumes, so users/settings/content remain across restarts.
- Seed is non-destructive (create-only for defaults), so existing admin/user config is not overwritten on restart.
- If you use your own Postgres/Redis, skip compose startup:
  `SKIP_DOCKER=true npm run dev`
- If you want to skip automatic DB migrate/seed:
  `SKIP_DB_SETUP=true npm run dev`
- Local backend auth uses `serverless-offline --ignoreJWTSignature` in `backend/package.json` to avoid a known offline JWT authorizer limitation.
- Local backend auth defaults to DB-backed mode in offline (`COGNITO_BYPASS_OFFLINE=true`) so you can run without a real Cognito/AWS setup.
- Local emails are bypassed by default in offline (`EMAIL_BYPASS_OFFLINE=true`) to avoid SES credential errors.
- Local blog image uploads are bypassed by default in offline (`S3_BYPASS_OFFLINE=true`) and stored under `frontend/public/uploads`.
- Backend local dev now auto-loads env from repository root `.env`; manual `source .env` is optional.
- Root DB scripts (`npm run db:migrate`, `npm run db:seed`, `npm run db:generate`) also auto-load repository `.env`.

### Run Services Separately (Optional)

```bash
# Optional infra only
npm run dev:infra:up

# Terminal 1: backend only
cd backend
npm run dev

# Terminal 2: frontend only
cd frontend
npm run dev
```

### Local Data Persistence

- Data is persisted by Docker named volumes:
  - `postgres_data`
  - `redis_data`
- Normal stop/start keeps data:
  - `npm run dev` then `Ctrl+C` then `npm run dev` again
  - `npm run dev:infra:down` then `npm run dev:infra:up`
- Reset all local infra data only when you explicitly want a clean slate:
  - `npm run dev:infra:reset`

### Make Yourself Admin (Local)

If you already registered and want access to `/admin`, run:

```bash
# from repository root
npm run user:make-admin -- --email your@email.com
```

Optional:

```bash
# grant super admin role
npm run user:make-admin -- --email your@email.com --role SUPER_ADMIN
```

Then log out and log back in so the new role is reflected in the UI.

### Local Troubleshooting

- Prisma `P1012 Environment variable not found: DATABASE_URL`:
  - Make sure `.env` exists at repository root and includes:
    `DATABASE_URL=postgresql://postgres:postgres@localhost:55432/saas_portal?schema=public`
  - Restart backend: `npm run dev:backend`
- Prisma `P2021 The table public.users does not exist`:
  - Ensure backend is using this repo `.env` (not a shell-exported `DATABASE_URL` from another project).
  - Stop dev processes, then run from repo root:
    `npm run db:migrate && npm run db:seed`
  - Start again with `npm run dev`.
- `source .env` returns `command not found`:
  - Quote any value with spaces in `.env` (for example `APP_NAME="Base SaaS Portal"`).
- PostgreSQL auth errors after Docker restart (`password authentication failed`):
  - Ensure `.env` `DATABASE_URL` credentials match `docker-compose.yml` defaults:
    `postgresql://postgres:postgres@localhost:55432/saas_portal?schema=public`
  - If you intentionally changed DB credentials, update both `.env` and your Docker/Postgres user setup.
- Docker compose startup fails with port already in use:
  - You likely already run your own local Postgres/Redis.
  - Start with `SKIP_DOCKER=true npm run dev`.
- `UnrecognizedClientException: The security token included in the request is invalid` on `/api/v1/auth/register`:
  - Your `.env` still contains placeholder AWS credentials (for example `your-access-key`).
  - Keep `COGNITO_BYPASS_OFFLINE=true` for local development, or set real AWS credentials plus real Cognito IDs if you want real Cognito flows locally.
- `Minified React error #418` and stale asset `404` (e.g. old hashed CSS file):
  - This is usually caused by a previously registered service worker serving outdated assets.
  - In development, the app now auto-unregisters service workers and clears caches on load.
  - If a stale tab remains open, close and reopen `http://localhost:3000` once.
- Login succeeds but `/api/v1/features` returns `401` in local:
  - Restart backend after config/code updates so `serverless-offline` reloads authorizer config.
  - Clear browser auth storage and login again:
    `localStorage.removeItem('accessToken'); localStorage.removeItem('refreshToken'); localStorage.removeItem('idToken');`
- Blog image upload fails with S3/CORS and URL contains `your-access-key`:
  - Your `.env` still uses placeholder AWS credentials.
  - For local development, set `S3_BYPASS_OFFLINE=true` (default) and restart backend.
  - With bypass enabled, images are uploaded through the API and saved locally to `frontend/public/uploads`.
  - If you want real S3 uploads locally, set `S3_BYPASS_OFFLINE=false`, configure valid AWS credentials, and ensure the target bucket has CORS allowing `http://localhost:3000` with `PUT`.

### Deploy

```bash
# Deploy to staging
npm run deploy:staging

# Deploy to production
npm run deploy:production
```

## 📁 Project Structure

```
SaaS2/
├── .github/workflows/     # CI/CD pipelines
├── frontend/              # React 19 SSR application
│   ├── public/            # Static assets, locales, manifest
│   ├── src/
│   │   ├── client/        # Client-side entry point
│   │   ├── server/        # SSR server
│   │   ├── components/    # React components
│   │   ├── contexts/      # React contexts
│   │   ├── hooks/         # Custom hooks
│   │   ├── i18n/          # Internationalization config
│   │   ├── pages/         # Page components
│   │   ├── theme/         # MUI theme configuration
│   │   └── utils/         # Utility functions
│   └── tests/             # Frontend tests
├── backend/               # Serverless backend
│   ├── prisma/            # Database schema & migrations
│   ├── src/
│   │   ├── functions/     # Lambda function handlers
│   │   ├── middleware/     # Shared middleware
│   │   └── utils/         # Shared utilities
│   ├── tests/             # Backend tests
│   └── serverless.yml     # Serverless Framework config
├── docs/api/              # API documentation (OpenAPI)
├── infrastructure/        # Additional infra configs
└── package.json           # Root workspace config
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Frontend tests only
npm run test:frontend

# Backend tests only
npm run test:backend
```

## 📖 API Documentation

Local API documentation frontend is available at `http://localhost:3003` (separate site/frontend).
The docs frontend proxies `/api/*` calls to your backend (`API_URL`) so "Try it out" works locally.
When `DOCS_URL` / `REACT_APP_DOCS_URL` is set to an absolute URL, `/api/v1/docs` redirects to that docs site.
The raw OpenAPI spec is available at `/api/v1/docs/openapi`.
Canonical spec files are stored at `docs/api/openapi.yml` and `backend/docs/openapi.yml`.
Set `REACT_APP_DOCS_URL` to expose docs from a separate domain/frontend (for example `https://docs.yourdomain.com`).
If docs run on a separate origin, set `REACT_APP_API_URL` so interactive requests target the correct API host.

### API Versioning

The template supports URL-based versioning.  
- Current stable routes are exposed under `/api/v1/*`
- A v2 preview health endpoint is available at `/api/v2/health`

## 🔧 Configuration

All configuration is managed through environment variables. See `.env.example` for all available options.

### New Developer Onboarding (Step-by-Step)

1. Copy env template:
   - `cp .env.example .env`
2. Fill minimum local values first:
   - `APP_URL`, `API_URL`, `DATABASE_URL`
3. Start local dependencies (automatic via `npm run dev`, optional manual):
   - `docker compose up -d postgres redis`
4. Install + Prisma:
   - `npm install`
   - `npm run db:generate`
5. Start app:
   - `npm run dev`
6. Register a user, grant admin:
   - `npm run user:make-admin -- --email your@email.com`
7. Open admin setup pages:
   - `/admin/settings` (Settings Hub)
   - `/admin/setup/environment` (full env + secret source guide)
   - `/admin/integrations/payments`
   - `/admin/integrations/zendesk`
   - `/admin/integrations/cognito`
   - `/admin/settings/platform` (GDPR defaults, onboarding steps, supported locales)
8. Validate:
   - Auth (login + forgot password + MFA)
   - Payments (`/pricing`)
   - Audit logs (`/admin/audit`)
   - Offline/PWA (`/offline`, `/manifest.json`)

### Environment Variables: Where to Get Keys & Secrets

#### Application

Variables:
- `APP_NAME`, `APP_URL`, `API_URL`, `REACT_APP_API_URL`, `REACT_APP_DOCS_URL`, `DOCS_URL`, `DOCS_PORT`, `DOCS_API_URL`, `NODE_ENV`, `APP_SECRET`

How to get/set:
- Set manually for your environment.
- Generate `APP_SECRET` with:
  - `openssl rand -hex 32`
- Variable mapping:
  - `APP_NAME`: Human-readable product name shown in UI.
  - `APP_URL`: Frontend origin (example local: `http://localhost:3000`).
  - `API_URL`: Backend API origin (example local: `http://localhost:3001`).
  - `REACT_APP_API_URL`: Optional direct API origin override for browser calls; leave empty to use same-origin `/api/v1`.
  - `REACT_APP_DOCS_URL`: Optional docs URL override used by landing/nav/footer/search links (path like `/docs` or absolute URL like `https://docs.yourdomain.com`).
  - `DOCS_URL`: Absolute docs site URL used by backend docs endpoint redirect (example local: `http://localhost:3003`).
  - `DOCS_PORT`: Local port for standalone docs frontend (default: `3003`).
  - `DOCS_API_URL`: Backend API origin proxied by docs frontend (default: `API_URL`).
  - `NODE_ENV`: `development`, `test`, or `production`.
  - `APP_SECRET`: Random server secret for signing/encryption use-cases.

#### AWS Configuration

Variables:
- `AWS_REGION`, `AWS_ACCOUNT_ID`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`

How to get/set:
- `AWS_ACCOUNT_ID`: AWS console account menu.
- `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`: IAM user access keys (or prefer IAM role in CI/CD).
- `AWS_REGION`: `eu-central-1` by default.
- Variable mapping:
  - `AWS_REGION`: Region for all AWS services (`eu-central-1` recommended default).
  - `AWS_ACCOUNT_ID`: AWS Console -> top-right account menu -> "Account ID".
  - `AWS_ACCESS_KEY_ID`: IAM -> Users -> Security credentials -> Create access key.
  - `AWS_SECRET_ACCESS_KEY`: Returned once when access key is created (store immediately).

#### Amazon Cognito

Variables:
- `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`, `COGNITO_CLIENT_SECRET`, `COGNITO_DOMAIN`
- `REACT_APP_COGNITO_CLIENT_ID`, `REACT_APP_COGNITO_DOMAIN`, `REACT_APP_GITHUB_OAUTH_URL`

How to get/set:
- AWS Console -> Cognito -> User Pools -> your pool.
- App integration tab provides client/domain values.
- Configure callback/logout URLs for your frontend domains.
- Variable mapping:
  - `COGNITO_USER_POOL_ID`: Cognito -> User pool overview -> Pool ID (`eu-central-1_xxxxx`).
  - `COGNITO_CLIENT_ID`: Cognito -> App clients -> Client ID.
  - `COGNITO_CLIENT_SECRET`: Cognito -> App clients -> Client secret (for confidential clients).
  - `COGNITO_DOMAIN`: Cognito -> App integration -> Hosted UI domain.
  - `REACT_APP_COGNITO_CLIENT_ID`: Same as `COGNITO_CLIENT_ID` for frontend auth flows.
  - `REACT_APP_COGNITO_DOMAIN`: Same as `COGNITO_DOMAIN` for frontend hosted UI redirects.
  - `REACT_APP_GITHUB_OAUTH_URL`: Optional direct GitHub OAuth URL override.

#### Social Login Providers

Variables:
- Google: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- Facebook: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`
- Apple: `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`
- GitHub: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`

How to get/set:
- Google Cloud Console -> APIs & Services -> Credentials.
- Meta for Developers -> App Dashboard.
- Apple Developer -> Certificates, IDs & Profiles.
- GitHub -> Settings -> Developer settings -> OAuth Apps.
- Use Cognito Hosted UI callback URL in each provider config.
- Variable mapping:
  - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: Google OAuth Web client credentials.
  - `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET`: Meta app credentials for Facebook Login.
  - `APPLE_CLIENT_ID`: Apple Services ID used for "Sign in with Apple".
  - `APPLE_TEAM_ID`: Apple Developer team identifier.
  - `APPLE_KEY_ID`: Key identifier for Apple Sign in private key.
  - `APPLE_PRIVATE_KEY`: `.p8` key content from Apple (store as secret).
  - `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`: GitHub OAuth App credentials.

#### Database (PostgreSQL / Aurora)

Variables:
- `DATABASE_URL`, `DATABASE_POOL_MIN`, `DATABASE_POOL_MAX`

How to get/set:
- Local: from docker/local Postgres credentials.
- AWS: RDS/Aurora endpoint + DB username/password.
- Keep connection strings in secrets manager for non-local environments.
- Variable mapping:
  - `DATABASE_URL`: Full Prisma connection string (host, port, db, user, password, schema).
  - `DATABASE_POOL_MIN`: Minimum pooled DB connections.
  - `DATABASE_POOL_MAX`: Maximum pooled DB connections.

#### Paddle (Preferred Payment Provider)

Variables:
- `PADDLE_VENDOR_ID`, `PADDLE_API_KEY`, `PADDLE_PUBLIC_KEY`, `PADDLE_CLIENT_TOKEN`
- `PADDLE_SANDBOX`, `PADDLE_WEBHOOK_SECRET`
- `REACT_APP_PADDLE_CLIENT_TOKEN`, `REACT_APP_PADDLE_ENV`
- `PADDLE_PRO_MONTHLY_PRICE_ID`, `PADDLE_PRO_YEARLY_PRICE_ID`
- `PADDLE_ENTERPRISE_MONTHLY_PRICE_ID`, `PADDLE_ENTERPRISE_YEARLY_PRICE_ID`
- `PAYMENT_PROVIDER`

How to get/set:
- Paddle Dashboard -> Developer Tools/API Keys (API key + client token).
- Paddle Dashboard -> Notifications/Webhooks (webhook signing secret).
- Paddle catalog (products/prices) for all `pri_...` price IDs.
- Set `PAYMENT_PROVIDER=paddle` to make Paddle active.
- Variable mapping:
  - `PADDLE_VENDOR_ID`: Paddle seller/vendor account identifier.
  - `PADDLE_API_KEY`: Paddle API key for backend API calls.
  - `PADDLE_PUBLIC_KEY`: Paddle public key (legacy/verification uses).
  - `PADDLE_CLIENT_TOKEN`: Paddle Billing client token for frontend checkout.
  - `PADDLE_SANDBOX`: `true` for sandbox, `false` for live.
  - `PADDLE_WEBHOOK_SECRET`: Webhook signing secret from Paddle notifications.
  - `REACT_APP_PADDLE_CLIENT_TOKEN`: Same value as `PADDLE_CLIENT_TOKEN` for frontend.
  - `REACT_APP_PADDLE_ENV`: `sandbox` or `production`.
  - `PADDLE_PRO_MONTHLY_PRICE_ID`, `PADDLE_PRO_YEARLY_PRICE_ID`: Pro price IDs (`pri_...`).
  - `PADDLE_ENTERPRISE_MONTHLY_PRICE_ID`, `PADDLE_ENTERPRISE_YEARLY_PRICE_ID`: Enterprise price IDs (`pri_...`).
  - `PAYMENT_PROVIDER`: Set to `paddle` or `stripe`.

#### Stripe (Alternative Provider)

Variables:
- `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PRO_MONTHLY_PRICE_ID`, `STRIPE_PRO_YEARLY_PRICE_ID`
- `STRIPE_ENTERPRISE_MONTHLY_PRICE_ID`, `STRIPE_ENTERPRISE_YEARLY_PRICE_ID`
- `PAYMENT_PROVIDER`

How to get/set:
- Stripe Dashboard -> Developers -> API keys.
- Stripe Dashboard -> Developers -> Webhooks (`whsec_...`).
- Stripe catalog prices (`price_...`) for each plan.
- Enable Stripe Tax / Automatic Tax where required.
- Variable mapping:
  - `STRIPE_SECRET_KEY`: Backend secret API key (`sk_...`).
  - `STRIPE_PUBLISHABLE_KEY`: Stripe publishable key (`pk_...`).
  - `STRIPE_WEBHOOK_SECRET`: Endpoint signing secret (`whsec_...`).
  - `STRIPE_PRO_MONTHLY_PRICE_ID`, `STRIPE_PRO_YEARLY_PRICE_ID`: Pro price IDs (`price_...`).
  - `STRIPE_ENTERPRISE_MONTHLY_PRICE_ID`, `STRIPE_ENTERPRISE_YEARLY_PRICE_ID`: Enterprise price IDs (`price_...`).
  - `PAYMENT_PROVIDER`: Set to `stripe` when Stripe is active provider.

#### Zendesk Chat

Variables:
- `ZENDESK_CHAT_KEY`, `ZENDESK_SUBDOMAIN`, `ZENDESK_ENABLED`

How to get/set:
- Zendesk Admin Center -> Messaging / Web Widget snippet.
- Copy snippet key and subdomain.
- Set `ZENDESK_ENABLED=true` when ready.
- Variable mapping:
  - `ZENDESK_CHAT_KEY`: Web Widget key from snippet (`key=...`).
  - `ZENDESK_SUBDOMAIN`: Your Zendesk subdomain (without `.zendesk.com`).
  - `ZENDESK_ENABLED`: `true` to render widget in app.

#### Email (SES)

Variables:
- `SES_REGION`, `SES_FROM_EMAIL`, `SES_REPLY_TO_EMAIL`

How to get/set:
- AWS SES console -> Verified identities.
- Verify sender domain/email and request production mode if needed.
- Variable mapping:
  - `SES_REGION`: SES region where identities are verified.
  - `SES_FROM_EMAIL`: Default sender address.
  - `SES_REPLY_TO_EMAIL`: Reply-to address shown to recipients.

#### S3 / CloudFront

Variables:
- `S3_BUCKET_NAME`, `S3_REGION`, `CLOUDFRONT_DISTRIBUTION_ID`, `CLOUDFRONT_DOMAIN`

How to get/set:
- AWS S3 console for bucket names/region.
- AWS CloudFront console for distribution ID/domain.
- Variable mapping:
  - `S3_BUCKET_NAME`: Upload bucket name.
  - `S3_REGION`: Region of the S3 bucket.
  - `CLOUDFRONT_DISTRIBUTION_ID`: Distribution ID used for invalidations.
  - `CLOUDFRONT_DOMAIN`: Distribution DNS name (`xxxx.cloudfront.net`).

#### Redis

Variables:
- `REDIS_URL`

How to get/set:
- Local Redis (`redis://localhost:6379`) or AWS ElastiCache endpoint.
- Variable mapping:
  - `REDIS_URL`: Full Redis connection string.

Runtime usage in this template:
- API response caching for hot read endpoints:
  - `/api/v1/public/config`
  - `/api/v1/blog/posts`
  - `/api/v1/blog/posts/{slug}`
  - `/api/v1/blog/categories`
  - `/api/v1/blog/tags`
  - `/api/v1/admin/config`
  - `/api/v1/admin/dashboard`
- Automatic cache invalidation on:
  - admin config updates
  - blog post/category/tag create/update/delete operations

#### Logging / GDPR / Defaults / Rate Limiting

Variables:
- `LOG_LEVEL`
- `GDPR_DATA_RETENTION_DAYS`, `GDPR_DELETION_GRACE_PERIOD_DAYS`
- `DEFAULT_TRIAL_DURATION_DAYS`
- `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX_REQUESTS`, `RATE_LIMIT_PREFIX`

How to get/set:
- Set based on your operational and legal/compliance requirements.
- Variable mapping:
  - `LOG_LEVEL`: Logging verbosity (`debug`, `info`, `warn`, `error`).
  - `GDPR_DATA_RETENTION_DAYS`: Retention period before archival/deletion.
  - `GDPR_DELETION_GRACE_PERIOD_DAYS`: Grace window before hard delete.
  - `DEFAULT_TRIAL_DURATION_DAYS`: Default feature trial duration.
  - `RATE_LIMIT_WINDOW_MS`: Rate-limit rolling window duration.
  - `RATE_LIMIT_MAX_REQUESTS`: Max requests per window per identity.
  - `RATE_LIMIT_PREFIX`: Redis key prefix used by the rate limiter (default: `rate_limit`).

Redis-backed rate limiting in this template:
- Enforced via Redis atomic counters with local in-memory fallback if Redis is unavailable.
- Applied to auth endpoints:
  - `/api/v1/auth/register`
  - `/api/v1/auth/login`
  - `/api/v1/auth/forgot-password`

#### CORS / Browser Networking

Variables:
- `CORS_ORIGIN`, `CORS_ORIGIN_2`, `CORS_ORIGIN_3`, `CORS_ORIGINS`
- `CORS_ALLOWED_METHODS`, `CORS_ALLOWED_HEADERS`, `CORS_EXPOSE_HEADERS`, `CORS_MAX_AGE`

How to get/set:
- Set `APP_URL` and `CORS_ORIGIN` to the same frontend origin in each environment.
- `CORS_ORIGIN` now defaults to `APP_URL` when omitted.
- Keep `CORS_ORIGIN` as a strict origin value (no wildcard).
- Set `CORS_ORIGIN_2` and `CORS_ORIGIN_3` for additional deployed frontend domains.
- Optional `CORS_ORIGINS` can be a comma-separated list for backend response headers.
- Keep `CORS_ALLOWED_HEADERS` aligned with any custom frontend headers.
- Frontend API calls default to same-origin `/api/v1` unless `REACT_APP_API_URL` is explicitly set.

Variable mapping:
- `CORS_ORIGIN`: primary frontend origin used by API Gateway/Lambda CORS headers.
- `CORS_ORIGIN_2`, `CORS_ORIGIN_3`: optional additional frontend origins included in API Gateway CORS allowlist.
- `CORS_ORIGINS`: optional comma-separated origin list used by backend response headers.
- `CORS_ALLOWED_METHODS`: value for `Access-Control-Allow-Methods`.
- `CORS_ALLOWED_HEADERS`: value for `Access-Control-Allow-Headers`.
- `CORS_EXPOSE_HEADERS`: value for `Access-Control-Expose-Headers`.
- `CORS_MAX_AGE`: preflight cache duration in seconds.

#### Monitoring / Troubleshooting

Variables:
- `MONITORING_API_5XX_THRESHOLD`, `MONITORING_API_4XX_THRESHOLD`, `MONITORING_API_P95_LATENCY_MS`

How to get/set:
- These values configure CloudWatch alarms created by Serverless for API health.
- Keep defaults to start, then tune based on expected traffic/latency.

Variable mapping:
- `MONITORING_API_5XX_THRESHOLD`: alarm threshold for API `5xx` sum over 5 minutes.
- `MONITORING_API_4XX_THRESHOLD`: alarm threshold for API `4xx` sum over 5 minutes.
- `MONITORING_API_P95_LATENCY_MS`: alarm threshold for API `Latency` p95 over 5 minutes.

Runtime monitoring in this template:
- Frontend automatically reports:
  - unhandled JS errors
  - unhandled promise rejections
  - API failures (including request IDs when available)
  - slow API calls
  - Core Web Vitals field metrics (`LCP`, `INP`, `CLS`) with per-visit ratings
- Admin visibility:
  - `/admin/monitoring` for real-time incident/activity overview
  - Core Web Vitals `p75` summaries and good/needs-improvement/poor shares in the monitoring dashboard
  - `/admin/audit` for full detailed event trails

#### Local Offline Helpers

Variables:
- `COGNITO_BYPASS_OFFLINE`, `EMAIL_BYPASS_OFFLINE`, `S3_BYPASS_OFFLINE`, `MAX_UPLOAD_SIZE_BYTES`

How to get/set:
- Use defaults for local development unless you explicitly want real AWS integrations locally.
- Set all to production-safe values in deployed environments.
- Variable mapping:
  - `COGNITO_BYPASS_OFFLINE`: `true` enables local DB-backed auth fallback in offline mode.
  - `EMAIL_BYPASS_OFFLINE`: `true` skips SES sends locally.
  - `S3_BYPASS_OFFLINE`: `true` stores uploads locally in offline mode.
  - `MAX_UPLOAD_SIZE_BYTES`: Max upload size accepted by blog upload endpoint.

### Payment Provider

Set `PAYMENT_PROVIDER` to either `paddle` or `stripe`. Configure the respective API keys.

#### Admin Pages for Integrations

Use these admin pages after login as an admin user:
- `/admin/settings` as the central Settings Hub (status + shortcuts)
- `/admin/setup/environment` for full environment variable and secret-source guidance
- `/admin/integrations/payments` for Paddle/Stripe setup and plan price IDs
- `/admin/integrations/zendesk` for Zendesk chat runtime config
- `/admin/integrations/cognito` for Cognito/MFA policy + social login toggles
- `/admin/settings/platform` for platform-level runtime config (GDPR defaults, onboarding, i18n)

The admin dashboard (`/admin`) includes integration readiness cards and quick links to these setup pages.

#### Paddle Setup (Preferred)

1. Create a Paddle account and configure your business profile/tax settings.
2. Create products and prices for:
   - `pro_monthly`
   - `pro_yearly`
   - `enterprise_monthly`
   - `enterprise_yearly`
3. Set backend environment variables:
   - `PAYMENT_PROVIDER=paddle`
   - `PADDLE_API_KEY`
   - `PADDLE_WEBHOOK_SECRET`
4. Set frontend environment variables:
   - `REACT_APP_PADDLE_CLIENT_TOKEN`
   - `REACT_APP_PADDLE_ENV` (`sandbox` or `production`)
5. In `/admin/integrations/payments`:
   - Fill Paddle `vendorId`
   - Fill all Paddle plan `priceId` fields
   - Save Paddle config
   - Set Active Provider to `paddle`
6. Configure Paddle webhook endpoint:
   - `https://<your-api-domain>/api/v1/payments/webhook/paddle`
7. Validate checkout from `/pricing`.

#### Stripe Setup (Fallback or Alternative)

1. Create Stripe products/prices for Pro and Enterprise monthly/yearly tiers.
2. Enable Stripe Tax / Automatic Tax for compliance.
3. Set backend environment variables:
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
4. Set frontend environment variable:
   - `STRIPE_PUBLISHABLE_KEY`
5. In `/admin/integrations/payments`:
   - Fill all Stripe plan `priceId` fields
   - Save Stripe config
   - Optionally set Active Provider to `stripe`
6. Configure Stripe webhook endpoint:
   - `https://<your-api-domain>/api/v1/payments/webhook/stripe`
7. Validate checkout from `/pricing`.

#### Zendesk Chat Setup

1. In Zendesk Admin Center, create/configure Messaging (Web Widget).
2. Copy your widget snippet key (`key=...`) and subdomain.
3. Open `/admin/integrations/zendesk` and set:
   - `Enable Zendesk Widget`
   - `chatKey`
   - `subdomain`
4. Save and refresh the app. The widget is loaded from runtime config.
5. Validate launcher visibility on app pages.

#### Amazon Cognito + MFA Setup

1. Configure Cognito User Pool:
   - Email as username
   - Auto-verify email
   - Enable software token MFA
   - Configure account recovery (verified email)
2. Configure app client + hosted UI domain and callback/logout URLs.
3. Set backend environment variables:
   - `COGNITO_USER_POOL_ID`
   - `COGNITO_CLIENT_ID`
   - `COGNITO_DOMAIN`
4. Configure social provider env vars as needed:
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
   - `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET`
   - `APPLE_CLIENT_ID` / `APPLE_TEAM_ID` / `APPLE_KEY_ID` / `APPLE_PRIVATE_KEY`
   - `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`
5. Open `/admin/integrations/cognito`:
   - Configure MFA policy flags
   - Enable/disable social login providers
   - Save settings
6. Validate:
   - `/login` social buttons
   - Forgot password flow
   - MFA setup/verification flow

### Audit Coverage

Audit trails now include:
- Server action events (register/login/profile updates/payments/features/GDPR/admin actions)
- Authenticated API route access (`API_ACCESS`)
- Authenticated frontend page visits (`PAGE_VIEW`)
- Optional tracked UI events (`UI_ACTION`)

Review everything in `/admin/audit` with filters for:
- user email
- action
- entity
- path contains

This enables tracing where a specific user has been and what actions they have taken.

### PWA / Offline Functionality

The template includes:
- Service worker registration (`frontend/src/client/index.js`)
- Workbox-powered service worker (`frontend/public/sw.js`)
- Offline sample page at `/offline`
- Web manifest at `/manifest.json` (`frontend/public/manifest.json`)
- Background queue/replay for selected write APIs (`frontend/src/utils/offlineSync.js`)
- Local offline cache for selected public GET APIs (blog/public config) (`frontend/src/utils/api.js`)

Current behavior and limits:
- Works offline after at least one successful online load (service worker must install first).
- App shell/routes are served from cache; navigation falls back to cached shell and then `/offline.html`.
- Selected write actions (`/users/me`, preferences, onboarding, feedback) are queued and replayed when online.
- Selected public GET data is served from local offline cache for up to 24 hours.
- `dashboard` and `profile` can open in offline snapshot mode when a recent cached user snapshot is available.
- Offline snapshot mode is explicitly restricted to read-only and never grants admin privileges.
- Authenticated API reads still require connectivity and a valid session.

To validate:
1. Build and run in production mode.
2. Open `/manifest.json` and verify icons/theme metadata.
3. Visit the pages you want available offline at least once while online.
4. Open `/offline`, then simulate offline mode in browser devtools.
5. Confirm cached navigation, public data fallback, and queued mutation replay behavior.

### Social Login Providers

Amazon Cognito social providers are conditionally provisioned from environment variables:
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
- `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET`
- `APPLE_CLIENT_ID` / `APPLE_TEAM_ID` / `APPLE_KEY_ID` / `APPLE_PRIVATE_KEY`

GitHub login is supported through configurable OAuth URL wiring (`REACT_APP_GITHUB_OAUTH_URL`) and social callback endpoints.

### Feature Flags

Feature flags are stored in the database and managed via the admin UI at `/admin/features`.

### Internationalization

Add new languages by creating a translation file in `frontend/public/locales/{lang}/translation.json`.

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request
