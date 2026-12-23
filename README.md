# FLUE · 플루

Korean-first health-information directory and illness-experience review portal. The public catalog, published reviews, and experience statistics are free to read. A verified Supabase account is required for community activity and optional point purchases.

## Run locally

Use Node.js 22 or newer and npm. Dependencies are locked in `package-lock.json`.

```sh
npm ci
npm run dev
```

Open [FLUE at 127.0.0.1:3000](http://127.0.0.1:3000). With no database credentials, FLUE runs in public-read mode using its 20-entry source directory. This mode includes search, cause pages, the public symptom index, help and the shop catalog. The review feed starts empty. There are no simulated accounts, reviews, or point balances.

### Connect Supabase

1. Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) and start Docker. Run `supabase start` to start the local stack and apply the migrations on first startup. For an approved non-local environment, link the intended project and apply the migrations with `supabase db push`.
2. Copy `.env.example` to `.env.local`. Configure the values below and restart Next.js.
3. Enable email/password registration and email confirmation in Supabase Auth. Set **Site URL** to the running application and allow its exact `/auth/confirm` callback URL. Use the Auth confirmation and password recovery templates that retain the requested redirect and complete the PKCE exchange. Users should open PKCE mail links in the browser used to request them. For templates using `token_hash` instead, append the `token_hash` and `type=signup` or `type=recovery` parameters to the supplied redirect URL, preserving its existing `next` parameter.
4. Register at [FLUE signup](http://127.0.0.1:3000/signup), then open the confirmation link in [local Mailpit](http://127.0.0.1:54324) in the same browser. The local stack captures mail in Mailpit. Once confirmed, open a disease page and choose **질병평 작성**. Production requires the operator’s SMTP configuration, delivery verification and Auth abuse controls.

| Environment variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project or local API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project publishable key or the local anonymous key |
| `NEXT_PUBLIC_SITE_URL` | Application origin, initially `http://127.0.0.1:3000` |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Operator-monitored email for member and guest privacy or rights requests |
| `FLUE_AUTH_MAIL_MODE` | Set to `team-only` to show a notice on signup and password recovery while using the hosted Supabase default mailer. This flag only controls the notice. Clear it and redeploy once custom SMTP delivery has been verified. Leave unset for local Mailpit. |
| `FLUE_DEV_SYMPTOM_LAB` | Default `false`. Synthetic rule playground, available only under `next dev` |

The application uses member JWTs with security-definer RPCs and scoped public views. It does not take a service-role key. The `flue` schema is private, with RLS enabled and direct table privileges revoked for web roles. Keep it out of the Supabase exposed-schema list. The public views expose only publication-safe fields. Private account, staff and write RPCs check caller identity or role in PostgreSQL. Staff bootstrap requires the project’s database operator and a verified account. Substitute the intended account UUID and grant only its operational role.

```sql
insert into flue.staff(user_id, role)
select id, 'admin'
from auth.users
where id = '<verified account UUID>'::uuid and email_confirmed_at is not null;
```

Use `moderator` for reports, appeals, and private inquiries, `editor` for catalog proposals and health drafts, and `clinical_reviewer` for clinical review. An editor cannot review their own draft. A staff member with `admin` can publish a reviewed version, restore an earlier reviewed version, configure shop prices and rates, and inspect audit records. Staff authorizations are stored in the database and never derived from browser-supplied profile metadata.

## KCD-9

After migrating Supabase, see [the KCD-9 import guide and reconciliation report](data/kcd/README.md). On the default local stack, use Python 3.10+ to run `python scripts/kcd.py --download --container supabase_db_flue --dry-run` and then `python scripts/kcd.py --container supabase_db_flue --apply`. Search links to [the classification browser](http://127.0.0.1:3000/classification) when a release is active. Raw source files and generated data stay outside Git.

## Data and operations

- Catalog metadata and official article links come from the [KDCA National Health Information Portal](https://health.kdca.go.kr/healthinfo/). `data/catalog.json` contains the source article IDs and verification date. `npm run seed:catalog` generates the initial catalog migration. For a database where the initial migration has already run, apply catalog changes through a new migration or the staff workflow.
- Real-data migrations do not seed patient experiences, clinical rules, or accounts. Synthetic database fixtures are created and destroyed in the test process. The optional symptom lab uses fictional signals and entirely in-memory React state.
- Public averages include published self-reports. Filter the detail page by identification basis, year, season, or known cause to adjust both charts and the list. Counts and denominators label inclusive and missing data. Age bands are excluded from public payloads and aggregates. Rankings require five published reviews and break ties by review count and then stable slug. Community searches return 10 entries at a time. Classification browsing and indexed Korean, English, alias and code searches return up to 25 nodes per request.
- The default economy grants 30 P at first verified account initialization, 30 P per member’s first contribution for a condition, and 20 P for an approved proposal. Review credits, reversals, and purchase charges retain their original amounts. All balance-sensitive writes lock the member profile row inside the transaction. Ledger event keys deduplicate retryable operations. A negative balance blocks purchases and leaves account and content deletion available.
- Review deletion removes the text, episode metadata, tags and reactions, and leaves the minimal credit-related record until account deletion. Account deletion removes the Auth user and cascades owned rows. Staff health-version provenance and de-identified audit history remain subject to the operator’s retention policy. Configure the support address and have the privacy and policy copy reviewed before public operation.

## Health information and release gates

The public symptom route is an educational index with links checked against Korean public sources and an [official 119 emergency contact](https://www.119.go.kr/Center119/main.do). No personalized symptom intake is deployed. When local clinical summaries are unavailable, illness pages link directly to the official resource and show its source-check date.

Health versions and rule versions are managed independently. Health drafts are created in `/admin`, reviewed by a separate clinical reviewer, and published by an administrator. For rule governance, insert a private `flue.rule_versions` draft with scope, versioned rules, sources, and approved test-case definitions through a controlled migration. The RPC supports `rule_review`, `rule_approve` and `rule_publish`, each with its own authorization and audit event. Publishing a rule version in the database never serves it from the application. An earlier approved version can be restored through the same publication path. Qualified clinical review, Korean emergency messaging validation, privacy and local legal/regulatory sign-off, and a separately reviewed production integration are required before collecting real symptom responses or activating personalized matching.

## Verification and deployment

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The SQL suite applies every migration to PGlite with stubbed Supabase identity claims and exercises SQL access as anonymous, verified member, unverified member and staff. It checks private data isolation, search, contribution and purchase idempotency, chart reconciliation, moderation, reporting, appeals, proposals and deletion. The default browser suite starts the production build with database settings unset and runs public flows at desktop and mobile sizes. Set `FLUE_BROWSER_CHANNEL=chrome` to use an installed Chrome and `FLUE_SCREENSHOT_DIR` to save screenshots.

To test authenticated flows, start a dedicated local Supabase stack for this repository with Mailpit on port 54324. Set `FLUE_E2E_SUPABASE=1` and export `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the local stack. Run `npm run test:e2e`. The suite starts the app on port 3030, confirms temporary fixture accounts through Mailpit, and exercises public access to published review text, editing, private reporting, two concurrent purchase RPCs, point reversal, password recovery and account deletion. It only accepts loopback Supabase URLs. Use a local database dedicated to testing because fixture accounts and reviews may remain if a run stops before cleanup.

For [Vercel deployment](https://vercel.com/docs/frameworks/full-stack/nextjs), select the Next.js framework, set the environment variables for the intended scoped instance, and use a Node.js runtime supported by the locked dependencies. Apply and verify migrations before switching traffic. Check email confirmation, password recovery, two separate member sessions, staff roles, concurrent purchases in separate connections, and the health and privacy gates before public launch. No hosted deployment is created by local setup.
