# TODO - Base SaaS Portal

Status legend: `[x]` done, `[~]` partial/needs work, `[ ]` not started

---

## Frontend

- [x] React 19 with server-side rendering (no Next.js/Remix)
- [x] MUI Material for authenticated areas
- [x] TailwindCSS for landing page
- [x] Dark mode with toggle on every page (top-right)
- [x] User profile setting for light/dark/system theme preference
- [x] Fully responsive across all devices
- [x] JavaScript only (no TypeScript)
- [x] Landing page with TailwindCSS
- [x] Blog section on landing page
- [x] Blog admin: rich text editor, image uploads, categories, tags
- [x] Protected pages (auth-gated)
- [x] Onboarding flow for new users
- [x] Internationalization: English (default) + French
- [x] Feedback collection system
- [x] Zendesk chat integration (configurable from admin)
- [x] Privacy policy & terms of use links in footer on every page
- [x] WCAG 2.1 accessibility (semantic HTML, keyboard nav, skip links, ARIA)
- [x] Offline sample page with service worker
- [x] Web app manifest for mobile installability (PWA)
- [x] Pricing page with 3 tiers (Free, Pro, Enterprise)
- [~] Frontend unit & integration tests (only utility/config tests exist; need component and page tests)
- [ ] E2E tests (Cypress or Playwright)

## Backend

- [x] Serverless Framework (no Express, no CDK, no SAM)
- [x] PostgreSQL with Prisma ORM
- [x] Database access only through Lambdas (no direct API-to-DB)
- [x] SQL injection prevention (Prisma parameterized queries)
- [x] RESTful API with OpenAPI documentation
- [x] API versioning (v1, v2 preview)
- [x] OAuth 2.0 token-based authentication
- [x] Rate limiting on auth endpoints (Redis-backed)
- [x] CORS, CSRF, XSS protection
- [x] Backend unit & integration tests (26 test files, good coverage)

## Authentication & Authorization

- [x] Amazon Cognito integration
- [x] Forgot password flow
- [x] MFA (TOTP) setup and verification
- [x] Social login: Google, Facebook, Apple, GitHub
- [x] Email verification
- [x] Token refresh mechanism
- [x] Auth managed from admin section (Cognito admin page)
- [x] Local dev bypass (DB-backed auth in offline mode)

## Payment

- [x] Paddle integration (preferred)
- [x] Stripe integration (alternative)
- [x] Both configurable from admin section
- [x] 3 pricing tiers: Free, Pro, Enterprise
- [x] Subscription management (create, cancel, view invoices)
- [x] Webhook handling for both providers
- [x] MRR stats page (admin only)
- [ ] Refund management
- [ ] Dunning/failed payment retry handling

## Feature Flags & Trials

- [x] Database-stored feature flags
- [x] Admin UI for feature flag management
- [x] Free trial system with configurable durations
- [x] Feature access control

## Auditing

- [x] Audit trails for user actions
- [x] Audit trails for admin activities
- [x] Audit log viewer with filters (user, action, entity, path)
- [x] API access logging
- [x] Page view tracking
- [x] UI action tracking

## Security & Compliance

- [x] GDPR: right to be forgotten (data deletion)
- [x] GDPR: right of portability (data export)
- [x] GDPR: consent management
- [x] Privacy policy page
- [x] Terms of use page
- [x] Data retention configuration
- [x] Deletion grace period

## Infrastructure & DevOps

- [x] serverless-offline for local development
- [x] CI/CD with GitHub Actions (ci.yml + deploy.yml)
- [x] Multi-stage deployment (dev, staging, production)
- [x] Infrastructure as Code via Serverless Framework
- [x] Docker support for local development
- [x] eu-central-1 as default AWS region
- [x] Lambda, ECR, API Gateway, CloudFront, S3
- [x] Aurora PostgreSQL (Prisma)
- [ ] Documented rollback strategy
- [ ] Disaster recovery / backup plan

## Admin Section

- [x] Admin dashboard with metrics
- [x] User management (list, delete, update, reset password)
- [x] Payment integration setup (Paddle + Stripe)
- [x] Cognito/MFA/social login configuration
- [x] Blog management (CRUD)
- [x] Feature flag management
- [x] Feedback management
- [x] Audit log viewer
- [x] Monitoring & incident resolution
- [x] System status
- [x] MRR analytics
- [x] Platform settings (GDPR defaults, onboarding, locales)
- [x] Landing page editor (no-code CMS)
- [x] Environment setup guide page

## Documentation

- [x] README with setup instructions
- [x] OpenAPI spec for API documentation
- [x] Standalone docs frontend (localhost:3003)
- [x] Environment variable guide with provider links
- [~] Architecture documentation (README has overview; no dedicated doc)

## Reusability

- [x] Template structure (configurable via env vars)
- [x] No hardcoded project-specific values
- [x] Modular serverless functions
- [~] Onboarding guide for new projects using this template (README covers dev setup; no dedicated template guide)

---

## Priority Items (Next Steps)

1. **Frontend tests** - Add component and page tests (currently only utility tests)
2. **E2E tests** - Add Cypress or Playwright for critical flows (register, login, checkout, blog)
3. **Refund management** - Add refund endpoints and admin UI for Paddle/Stripe
4. **Dunning** - Handle failed payment retries gracefully
5. **Rollback strategy** - Document deployment rollback procedures
6. **Architecture docs** - Create dedicated architecture documentation
7. **Template guide** - Document how to fork and customize for a new project
