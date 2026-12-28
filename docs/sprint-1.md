# Sprint 1 implementation checklist

- [x] Initialize the repository, dependency lock, environment contract and PostgreSQL setup.
- [x] Add the Prisma schema and initial migration.
- [x] Implement credential registration, email verification, login, Google sign-in and password reset.
- [x] Enforce current account status, session revocation, role permissions, and role-based routing.
- [x] Implement onboarding, profile updates and applications for professional roles.
- [x] Implement administrator bootstrap, user search and filters, account and role management, and audit history.
- [x] Build the French mobile-first UI, role dashboards and installation assets.
- [x] Verify migrations, unit, integration and browser tests, lint, types and production build.
- [x] Document setup, operations, hosting and the Android integration design.

## Launch acceptance

- [ ] Configure live Google OAuth credentials and verify first sign-in, onboarding, repeat sign-in, and suspended-account handling with a Google test user.
- [ ] Configure the production SMTP sender and verify real delivery of registration and reset mail.
- [ ] Review the published terms and privacy copy, approve hosting, and bootstrap the first administrator in that environment.

Playwright runs against the optimized app and a disposable PostgreSQL database. Google claim handling and identity persistence are exercised with test claims. Hosted acceptance uses real provider credentials. The Android build is planned for a future sprint.
