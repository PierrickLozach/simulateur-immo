# Goals - Base SaaS Portal

## Vision

Build a production-ready, fully reusable SaaS template with a React 19 frontend and serverless Node.js backend on AWS. The template must be secure, scalable, GDPR-compliant, and ready to serve as the foundation for any SaaS product.

---

## G1 - Modern, Responsive Frontend

Build a polished React 19 frontend using MUI Material (authenticated areas) and TailwindCSS (landing page). The UI must be fully responsive across all devices and support dark mode (toggle on every page + user profile setting for light/dark/system). Code in JavaScript (no TypeScript, no Next.js, no Remix). Use React 19 server components for SSR to improve SEO and initial load times.

## G2 - Tiered Registration & Pricing

Offer at least 3 registration/pricing tiers (Free, Pro, Enterprise). Payment processing via Paddle (preferred) or Stripe, both configurable from the admin section. The payment provider must handle taxes properly based on the buyer's country. An admin-only MRR stats page is required.

## G3 - Blog & Content Management

Provide a fully-featured blog section on the landing page, manageable from the admin area. Support rich text editing, image uploads, categories, tags, and all standard blog features.

## G4 - Authentication & Authorization

Use Amazon Cognito for authentication and authorization. Support forgot password, MFA (TOTP), and social login (Google, Facebook, Apple, GitHub). Manage auth settings from the admin section. OAuth tokens for API access by third-party developers.

## G5 - Feature Flags & Free Trials

Implement database-stored feature flags with an admin UI to enable/disable features or roll out updates gradually. Free trial durations and other settings must be configurable by admins. Actual features will be developed separately.

## G6 - Internationalization

Support multiple languages using resource files. Start with English (default) and French. The system must be easily extensible to additional languages.

## G7 - Serverless Backend on AWS

Use the Serverless Framework (not AWS CDK, SAM, or Express). Deploy to AWS Lambda behind API Gateway. Use PostgreSQL (Aurora) with Prisma ORM. All database access goes through Lambdas only - no direct DB access from the API. Prevent SQL injections. RESTful API must be documented (OpenAPI) and support versioning.

## G8 - Security, Compliance & GDPR

Comply with all minimum legal requirements. Implement GDPR right to be forgotten and right of portability. Show privacy policy and terms of use links in the footer of every page. WCAG 2.0/2.1 accessibility compliance. CORS, CSRF, XSS protection. Rate limiting on sensitive endpoints.

## G9 - Audit Trails

Log important user actions and admin activities with audit trails. Provide an admin UI for reviewing audit logs with filtering capabilities.

## G10 - User Engagement

Implement smooth onboarding for new users. Collect and act on user feedback. Integrate Zendesk chat as a configurable placeholder for support. Offline functionality sample page using service workers. Web app manifest for mobile installability.

## G11 - Testing

Unit and integration tests for both frontend and backend using Mocha or similar. Tests must be clear and readable.

## G12 - DevOps & Infrastructure

Use serverless-offline for local development. Deploy to AWS (not Amplify) using CI/CD with GitHub Actions. Default region: eu-central-1. Infrastructure defined via Serverless Framework. Use Lambda, ECR, API Gateway, CloudFront, Aurora. Docker support for local dev.

## G13 - Reusability

The entire website and backend must be templated and fully reusable for other projects.
