# JIBGO

JIBGO is a French-first food delivery platform getting ready to launch in La Marsa, Tunisia. Sprint 1 ships registration, identity verification, account management, professional applications, administration, and an installable web app. See the [Sprint 1 checklist](docs/sprint-1.md).

## Local setup

Use Node.js 22.13+ or 24 LTS, pnpm (pinned in `package.json`), and Docker Compose. From the checkout:

```bash
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
openssl rand -base64 48
```

Copy the generated value into `AUTH_SECRET` in your local `.env`. Then run:

```bash
docker compose up -d --wait
pnpm db:deploy
pnpm db:generate
pnpm dev
```

Open [JIBGO on localhost](http://localhost:3000). Use the exact origin in `AUTH_URL` so authentication cookies and request-origin checks agree. With local file delivery, private JSON messages appear in `.local-mail/`. Open the link from the appropriate message in the same browser. The verification form asks for the original signup password. Remove obsolete local outbox messages when finished.

Set `DATABASE_URL` to a dedicated PostgreSQL 17 database if you already have a local server. Match the Compose password and port in the database URL when changing them. For schema development, use `pnpm db:migrate --name description` and review the generated SQL. Use `pnpm db:deploy` to apply versioned migrations in other environments. PostgreSQL CHECK constraints that Prisma cannot express are maintained in the SQL migrations.

On machines with an exhausted file-watcher limit, the development server can use polling with `WATCHPACK_POLLING=true pnpm dev --webpack`. To test the optimized server, run `pnpm build` and then `pnpm start`.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL used by the application and Prisma migrations. |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` | Local Compose database setup and host port. |
| `AUTH_URL` | Canonical origin, without a path. HTTPS is required in production mode. |
| `AUTH_SECRET` | Private Auth.js secret of at least 32 characters. Generate a separate random value per environment. |
| `APP_ENV` | `local` permits loopback HTTP and local email files. `production` requires HTTPS and SMTP and is the default. |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Optional pair of Google web OAuth credentials. |
| `GOOGLE_MAPS_BROWSER_KEY` | Optional website-restricted API key for the Google Maps JavaScript API. |
| `GOOGLE_MAPS_MAP_ID` | Google Maps map ID for the selectable pin. Required with a Maps key in production. Local mode defaults to `DEMO_MAP_ID`. |
| `MAIL_TRANSPORT` | `file` for local development or `smtp` for production. |
| `MAIL_FROM` | Sender, preferably an address on a verified domain for SMTP. |
| `MAIL_DIRECTORY` | Local mail destination, default `.local-mail`. Keep it outside served directories. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | SMTP host, port, and TLS mode. Use port 587 with `false` for required STARTTLS or port 465 with `true` for implicit TLS. |
| `SMTP_USER`, `SMTP_PASSWORD` | SMTP credentials when the server requires authentication. Configure both together. |
| `CLIENT_IP_HEADER` | Optional trusted proxy header for an extra per-IP rate limit. Set it only when the edge overwrites the configured header, or appends the verified client IP as the rightmost address. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`, `ADMIN_PHONE` | One-time administrator bootstrap inputs. Use an email you control and a unique password of at least 16 characters. Remove these values after bootstrap. |
| `TEST_DATABASE_URL`, `TEST_E2E_DATABASE_URL` | Separate, disposable, migrated integration and browser-test database URLs. Database names end in `_test`. |

### Bootstrap an administrator

Populate the `ADMIN_*` variables in a local one-time environment or a secure production shell, then run `pnpm admin:bootstrap`. It creates a verified administrator with a client profile, records an audit event, and leaves an existing active administrator with the same email unchanged on repeat runs. Use an unused email. Bootstrap refuses to promote an existing client or OAuth identity. An administrator can apply for an additional professional role from their account. A second administrator can approve it.

### Google sign-in

Register a **Web application** OAuth client in Google Cloud and set the authorized redirect URI to `http://localhost:3000/api/auth/callback/google` for local development and `<HTTPS origin>/api/auth/callback/google` for the hosted environment. For a Google OAuth app in testing mode, add the Google accounts you will use as test users. Set both Google environment variables and restart the app. [Google OpenID Connect configuration](https://developers.google.com/identity/openid-connect/openid-connect)

Manually verify a new Google account reaches onboarding, can complete a profile and lands on the shopping homepage for customers, or the appropriate dashboard or pending application view for other roles. Log out, sign in again, and check it reuses the same account. Try Google with a pre-existing credentials email and check that it declines the sign-in and keeps the existing account separate. Suspend an OAuth account from admin and check new and existing sessions lose access. Auth.js uses the verified Google subject and claims to identify OAuth accounts. Onboarding prefills available names from those claims. JIBGO stores the Google account identifier without access or refresh tokens.

### Account location

Customers can select or update their delivery location directly on the shopping homepage after signing in, and browse commerces immediately. Known commerce locations are sorted nearest first. Alternatively open **Mon compte → Ma localisation**. Pick a point on Google Maps, use the device position after granting browser permission, or enter coordinates. Saving replaces the single location on your account. You can delete it from the same page. The browser asks for device location only when you request it. Geolocation works on HTTPS or localhost. [Browser geolocation](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition)

To enable the interactive map, enable Maps JavaScript API with billing in Google Cloud and set `GOOGLE_MAPS_BROWSER_KEY`. Restrict the key to Maps JavaScript API and the website origins you use, such as `http://localhost:3000` and your hosted HTTPS origin. Create a map ID for production and set `GOOGLE_MAPS_MAP_ID`. Restart the server after changing these variables. Device location, manual coordinates and the link to open a point in Google Maps work without the browser key. [Google Maps API setup](https://developers.google.com/maps/documentation/javascript/get-api-key), [map ID setup](https://developers.google.com/maps/documentation/javascript/advanced-markers/start)

### Email and sessions

Verification links last 24 hours. Reset links last 30 minutes, can be used once, and newer reset requests replace older ones. A reset can recover an unverified email registration. The verified mailbox owner then completes onboarding with their own profile details. Mail is delivered after a generic registration or recovery response. File-based messages contain usable links and are accessible to the local account running JIBGO. Before launch, test real SMTP delivery for both flows, including spam placement and authenticated TLS.

Web sessions use Auth.js encrypted JWTs in HTTP-only cookies. HTTPS enables the Secure cookie flag. JIBGO checks the current user and the session version while resolving sessions, and checks current permissions on protected pages and endpoints. Logout, password reset and administrator status changes invalidate prior web sessions for the account. Professional approval and revocation take effect on the next authorized request.

Sensitive endpoints use PostgreSQL-backed throttles shared by app instances. JSON mutations require the canonical browser origin. Auth.js validates CSRF tokens on its own browser endpoints. Apply the reverse proxy’s request and connection limits for a public deployment.

## Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Vitest runs unit tests by default. To include database integration tests, create a PostgreSQL database such as `jibgo_test`, apply the migrations there with `DATABASE_URL` pointed at that database, and export its URL as `TEST_DATABASE_URL`. For Playwright, repeat with a separate database such as `jibgo_e2e_test` and export `TEST_E2E_DATABASE_URL`. Playwright starts the production build on localhost port 3107, runs the admin bootstrap with temporary test credentials, and uses a private temporary mail outbox.

## PWA installation

Visit JIBGO over HTTPS or localhost. In a supported browser, use **Install app** or **Add to Home Screen**. The service worker pre-caches the offline fallback and app icons. Page navigation uses the network. API, authenticated responses, and user data stay out of the service worker cache.

## Store catalog

The public catalog is at `/commerces`. To load a real menu, run `pnpm catalog:import /path/to/store.json` after migrating the database. The file accepts a `slug`, `name`, `type` (`RESTAURANT` or `GROCERY`), `published`, and a `products` array. Each product has a `slug`, `name`, `category`, and `price`. Optional `logo`, `cover`, and product `image` paths refer to assets under `public/catalog/`.

Run `pnpm catalog:import catalog/mlewi-eljanoub.json` to load Mlewi Eljanoub with its logo, cover, 13 dishes and 9 drinks. The drink prices and photos come from the [L’Aouina menu on Yassir](https://delivery.yassir.com/fr/restaurants/6671765b938e7a5ccf0d60ee/%D9%85%D9%84%D8%A7%D9%88%D9%8A-%D8%A7%D9%84%D8%AC%D9%86%D9%88%D8%A8-Aouina). The [artwork notes](catalog/mlewi-eljanoub-artwork.md) record the screenshot references for the replacement photos.

Store manifests can include a `phone` in international E.164 format, an `address`, and a `location` with `lat` and `lng`. The menu page links to Google Maps directions using the coordinates when supplied or the address otherwise.

Enter prices in integer millimes. Set `price.sellingPriceMillimes` when the final selling price is supplied. When both components are known, use `price.storePriceMillimes` and `price.commissionMillimes` to calculate the selling price. If all three are supplied, the import verifies that they agree. Keep store-cost data outside public assets. Reimporting updates matching store and product slugs and preserves products omitted from a partial import.

Use `ingredients` for the list of removable ingredient names and `harissaDefault` for the initial level from 0 to 100. A null harissa level hides the slider. Define shared `supplements` on the store with a `slug`, `name`, and `price` for each option. Each imported product receives the shared list unless it supplies a subset in `supplementSlugs`. Use an empty list to turn off supplements on a product.

The browser saves a separate basket per store. `/api/cart/quote` validates that all products belong to the selected store, reads current selling prices from PostgreSQL, and adds a 1,500 DT service fee and a 2,000 DT delivery fee once per basket.

### Delivery checkout

Open **Mes paniers** to see each store's logo and quoted total. The store basket lets customers edit quantities and product options or add drinks. Checkout returns to the same basket after sign-in, confirms a Tunisian phone number, and requires a selected delivery point. The map accepts a tap, device GPS with permission, or coordinates. It uses Google Maps when configured and [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) otherwise.

`POST /api/orders` verifies the active client and the current total, then records the order, phone, and delivery point for one store. Repeating a submission with the same request ID returns the original order. The customer's receipt is at `/commandes/[id]`.

**Mes commandes** appears beside the basket and displays a badge for pending orders. The list and receipts refresh their statuses automatically. Approved couriers use **Espace livreur → Commandes** to view pending orders and pickup details. Accepting assigns the order to one courier, who can then call the customer, open GPS directions, and confirm pickup. Statuses progress from **En attente** to **Acceptée** to **Récupérée**.

## Hosting

The repository includes a [Render Blueprint](render.yaml) for a small paid Node web service with persistent PostgreSQL in Frankfurt. Review the plans and approve provisioning before applying the Blueprint. Set the canonical HTTPS hostname and SMTP values in the service environment. The Blueprint installs the locked dependencies, runs `pnpm build`, applies migrations with `pnpm db:deploy` before release, and checks database readiness at `/api/health`. Its PostgreSQL service uses the private network and blocks public database connections by default. Bootstrap the administrator from the web service shell. [Render Blueprint reference](https://render.com/docs/blueprint-spec), [Render pricing](https://render.com/pricing), [Render database networking](https://render.com/docs/postgresql-creating-connecting)

A small Linux host is an alternative. Run the same commands with a supported Node version, a maintained PostgreSQL instance, a TLS reverse proxy and persistent backups. For a database on a separate public host, use a verified TLS connection. Keep preview credentials separate from production and validate the host's terms before selecting a free plan. Render's free database expires and its free web plan is designed for previews. [Render free-plan limits](https://render.com/docs/free)

## Future Android build

The APK will use a separate Capacitor client that shares UI components, validation and API types. The Next.js server stays hosted over HTTPS. The APK will call the hosted API and bundled screens will use a native authentication client behind a separate credential transport.

- Use an installed-app OAuth client and the system browser or Chrome Custom Tabs. Start an authorization-code flow with PKCE S256 and state through an established OAuth/OIDC implementation.
- Register an HTTPS Android App Link with Digital Asset Links, verify the callback’s origin and path, validate state, and exchange the one-time code with its PKCE verifier. Use a separate native client registration and keep confidential credentials on the server.
- Validate the resulting identity at the hosted backend. Use short-lived mobile access credentials and rotate refresh credentials. Require live account and role checks for mobile authorization just as on web.
- Store refresh credentials using a reviewed Android Keystore-backed secure storage integration. Keep short-lived access tokens in memory where practical, remove stored credentials on logout, and test revocation and app-link handling on real devices.

Native authentication and the APK are future work. [OAuth for native apps](https://www.rfc-editor.org/info/rfc8252/), [Android App Links](https://developer.android.com/training/app-links)

## Project map

- `src/app/` contains the App Router UI and REST entry points.
- `src/modules/` contains services, queries, policies, schemas, DTOs and feature UI.
- `src/components/` contains reusable layouts and shadcn/ui components.
- `prisma/` contains user, role and profile records, OAuth accounts, one-time tokens, audit events, and rate-limit counters.
- `public/` contains the brand assets and offline service worker assets.
- `tests/` contains Vitest unit and PostgreSQL integration tests and Playwright browser tests.

Prisma 7 is pinned for compatibility with the Auth.js Prisma adapter. The PostgreSQL driver can emit an upstream deprecation warning during overlapping queries inside Prisma transactions. The integration and browser checks exercise those transactions on pg 8. The Next.js integration uses the Auth.js v5 prerelease. SMTP uses the patched standalone Nodemailer release. Launch work includes business-approved terms and privacy text, live Google and SMTP acceptance, durable retries for transactional mail, delivery observability, expired-token retention policy, and a decision on administrator MFA. [Prisma and Auth.js compatibility](https://www.prisma.io/docs/guides/authentication/authjs/nextjs)

### Courier daily revenue

Approved couriers can open `/livreur/revenus` and select a calendar date in the Africa/Tunis timezone. Only their orders explicitly confirmed as delivered and paid count; accepting or picking up a delivery does not book earnings. The order's restaurant-cost snapshot includes both products and supplements. If the original purchase price was unavailable (including older orders), the courier must declare the actual amount paid to the commerce when confirming delivery; this amount is visibly marked as declared.

All calculations use integer millimes. Product commission = order subtotal minus restaurant cost. The courier receives the complete delivery fee plus half the product commission (rounded down to a millime); JIBGO receives the remaining commission plus service fees. Cash collected equals restaurant purchases plus courier revenues plus JIBGO dues. The report shows calculated dues, not payment/remittance history. The financial snapshot and delivery timestamp are retained, so later catalog edits or repeated delivery confirmations cannot change historical earnings.

Only the explicitly flagged preview environment with mail disabled seeds the two temporary test accounts and ten synthetic delivered orders (marked “démo”) over five days when importing Benkay. These are strictly for disposable test data, not real customer operations. Reimports do not duplicate the sample deliveries or overwrite existing accounts.

### Espace restaurant et import IA

A verified provider with pending or approved restaurant status can prepare an independently owned draft restaurant at
`/provider/dashboard`, create/rename/reorder categories, maintain products and
availability, upload product photos, and reuse ingredient/sauce/supplement
templates. Templates are copied to products (or merged across a category), so
individual products can then be customized; updating a template does not silently
change existing products. Store details and an explicit publication switch control
customer visibility. A pending provider cannot publish. New restaurant onboarding first requires a logo, a cover photo, a short description, an AI review (signed and bound to the owner and submitted assets), and explicit acceptance of the customer-facing JIBGO commission. The app records the consent version and timestamp. Image improvements are optional previews of edits to the owner’s original photos. After saving the presentation, the AI menu importer opens. Administrators configure markup at `/admin/pricing`.
All amounts are integer millimes; default markups are 500 (<4 DT), 1000
(4–10 DT inclusive), 1500 (>10–15 DT inclusive), and 2000 (>15 DT).
Public prices are computed server-side, including selected paid supplements.
Legacy imported catalogs and historical orders are not repriced.

Set `OPENAI_API_KEY` on the server to enable menu import. Optional
`OPENAI_MENU_MODEL` and `OPENAI_MENU_IMAGE_MODEL` override the configured text/vision
and image models. The restaurant dashboard opens the AI import tab by default.
Import accepts menu PDFs, scans, and ordinary photos of dishes (up to four pages
combined per batch), including a smartphone camera capture. PDF pages are rasterized
in the browser with the shipped PDF.js worker. AI extracts up to 50 menu items or
proposes menu items for recognizable food photos, using their original image crops.
Dish-photo prices are always blank. AI-suggested visible ingredients are separated
from explicit menu text and require restaurant-owner verification before adding
the product; only genuinely removable ingredients should remain in the options list.
Non-food restaurant photos are skipped rather than invented into menu products.
Review and edit all names, categories, prices, and approximate photo crops before
saving. Missing or unclear prices require manual input. Generated photos are
optional and marked as illustrations. Limits: 5 extractions and 4 image
generations or branding edits per provider per UTC day; shared limits 15/10 respectively. Branding reviews have independent daily limits of 5 per provider and 15 globally.
AI API calls are billed to the configured OpenAI project. No key is sent to clients.
The explicit private preview account is seeded only if
`JIBGO_PREVIEW=true`, `MAIL_TRANSPORT=disabled`, and the deployment secret
`JIBGO_DEMO_PROVIDER_PASSWORD` is present. Email: `restaurant@test.com`.
The seed creates a draft demo restaurant only once; subsequent deploys preserve
merchant edits. Never use the preview credential in production.

### Interface languages

JIBGO supports Tunisian Arabic written in Latin Arabizi (default, `tn`, displayed as Tounsi), French, and English. The header language selector stores a
one-year `jibgo_locale` cookie and refreshes the current route. It does not
modify account roles, delivery data, restaurant menu content, or prices.

Translations are maintained in `src/modules/i18n/dictionaries.ts`. For
server components, use `const t = await getT()`; for client components, use
`const t = useT()`. Use the French source text as the key and add both
English and Tunisian translations. Dynamic text uses numbered placeholders
(e.g. `t("Bonjour {0}.", name)`). Keep identifiers, enum values, and
restaurant-entered names/descriptions unchanged. API messages and validation
errors are translated when presented to the user.

For Tounsi, prefer short, natural Tunisian chat language, familiar words such as
menu, panier and livraison, and useful calls to action rather than literal
translations. Keep operational and financial messages precise. The customer
headline is “Chahit 7aja? JIBGO yjibhelek lebeb darek!”.
