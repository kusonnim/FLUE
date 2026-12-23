# FLUE · 플루

Korean-first health-information directory and illness-experience review portal. The public catalog, published reviews, and experience statistics are free to read. A signed-in Supabase account is required for community activity and optional point purchases.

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
3. Enable email/password signup. Hosted FLUE uses `FLUE_AUTH_MAIL_MODE=instant` with **Confirm email** off and Google and anonymous sign-ins disabled. Signup returns a session immediately. The registration form explains that forgotten passwords cannot be recovered. Recovery pages, actions and callbacks are disabled in this mode. The local stack keeps confirmation enabled with Mailpit to exercise the optional mail flow.
4. To restore verified signup later, first configure and test mail delivery. Require existing signed-in members to verify their addresses separately before offering recovery. Auto-confirmed accounts have no historical proof of mailbox ownership. Only then enable **Confirm email** and set `FLUE_AUTH_MAIL_MODE=verified`. Set **Site URL** to the running application and allow its exact `/auth/confirm` callback URL. Use the Auth confirmation and password recovery templates that retain the requested redirect and complete the PKCE exchange. Users should open PKCE mail links in the browser used to request them. For templates using `token_hash` instead, append the `token_hash` and `type=signup` or `type=recovery` parameters to the supplied redirect URL, preserving its existing `next` parameter.
5. For local Mailpit testing, register at [FLUE signup](http://127.0.0.1:3000/signup), then open the confirmation link in [local Mailpit](http://127.0.0.1:54324) in the same browser. The local stack captures mail in Mailpit. Once confirmed, open a disease page and choose **질병평 작성**. Keep Supabase Auth rate limits active in both modes.

| Environment variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project or local API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project publishable key or the local anonymous key |
| `NEXT_PUBLIC_SITE_URL` | Application origin, initially `http://127.0.0.1:3000` |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Operator-monitored email for member and guest privacy or rights requests |
| `FLUE_AUTH_MAIL_MODE` | `instant` disables mail actions. `verified` opts into confirmation and recovery. Unset defaults to instant on hosted deployments and verified on the local loopback stack. |
| `FLUE_DEV_SYMPTOM_LAB` | Default `false`. Synthetic rule playground, available only under `next dev` |

The application uses member JWTs with security-definer RPCs and scoped public views. It does not take a service-role key. The `flue` schema is private, with RLS enabled and direct table privileges revoked for web roles. Keep it out of the Supabase exposed-schema list. The public views expose only publication-safe fields. Private account, staff and write RPCs check caller identity or role in PostgreSQL. With confirmation disabled, Supabase sets `email_confirmed_at` automatically. FLUE uses this field only as a Supabase account activation check. Never rely on an email address or that timestamp for identity, support access, role grants or account recovery. The database operator must independently verify the staff member and their control of the specific account UUID before granting a role.

```sql
insert into flue.staff(user_id, role)
select id, 'admin'
from auth.users
where id = '<independently checked account UUID>'::uuid and email_confirmed_at is not null;
```

Use `moderator` for reports, appeals, and private inquiries, `editor` for catalog proposals and health drafts, and `clinical_reviewer` for clinical review. An editor cannot review their own draft. A staff member with `admin` can publish a reviewed version, restore an earlier reviewed version, configure shop prices and rates, and inspect audit records. Staff authorizations are stored in the database and never derived from browser-supplied profile metadata.

## KCD-9

After migrating Supabase, see [the KCD-9 import guide and reconciliation report](data/kcd/README.md). On the default local stack, use Python 3.10+ to run `python scripts/kcd.py --download --container supabase_db_flue --dry-run` and then `python scripts/kcd.py --container supabase_db_flue --apply`. Search links to [the classification browser](http://127.0.0.1:3000/classification) when a release is active. Raw source files and generated data stay outside Git.

## Data and operations

- Catalog metadata and official article links come from the [KDCA National Health Information Portal](https://health.kdca.go.kr/healthinfo/). `data/catalog.json` contains the source article IDs and verification date. `npm run seed:catalog` generates the initial catalog migration. For a database where the initial migration has already run, apply catalog changes through a new migration or the staff workflow.
- Real-data migrations do not seed patient experiences, clinical rules, or accounts. Synthetic database fixtures are created and destroyed in the test process. The optional symptom lab uses fictional signals and entirely in-memory React state.
- Public averages include published self-reports. Filter the detail page by identification basis, year, season, or known cause to adjust both charts and the list. Counts and denominators label inclusive and missing data. Age bands are excluded from public payloads and aggregates. Rankings require five published reviews and break ties by review count and then stable slug. Community searches return 10 entries at a time. Classification browsing and indexed Korean, English, alias and code searches return up to 25 nodes per request.
- Vercel deployments use [BotID Basic](https://vercel.com/docs/botid) on signup, login, optional recovery and review form submissions. Both client and server explicitly request the free Basic level. This protects the application endpoints. Direct Supabase calls keep their own Auth rate limits and database controls. Supabase-native CAPTCHA additionally requires a provider key pair and matching client tokens.
- Each account can submit three successful review creates or edits per rolling minute and five new reviews per rolling 24 hours. Deleted reviews still count. The private write window holds at most three timestamps per profile and is deleted with the account.
- The default economy grants 30 P at first account initialization, 30 P per member’s first contribution for a condition, and 20 P for an approved proposal. Review credits, reversals, and purchase charges retain their original amounts. All balance-sensitive writes lock the member profile row inside the transaction. Ledger event keys deduplicate retryable operations. A negative balance blocks purchases and leaves account and content deletion available.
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

The SQL suite applies every migration to PGlite with stubbed Supabase identity claims and exercises SQL access as anonymous, active member, inactive member and staff. It checks private data isolation, search, contribution and purchase idempotency, chart reconciliation, moderation, reporting, appeals, proposals and deletion. The default browser suite starts the production build with database settings unset and runs public flows at desktop and mobile sizes. Set `FLUE_BROWSER_CHANNEL=chrome` to use an installed Chrome and `FLUE_SCREENSHOT_DIR` to save screenshots.

To test authenticated flows, start a dedicated local Supabase stack for this repository with Mailpit on port 54324. Set `FLUE_E2E_SUPABASE=1` and export `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the local stack. Run `npm run test:e2e`. The suite starts the app on port 3030, confirms temporary fixture accounts through Mailpit, and exercises public access to published review text, editing, private reporting, two concurrent purchase RPCs, point reversal, password recovery and account deletion. For the immediate signup suite, start an isolated local Supabase instance with `[auth.email] enable_confirmations = false`, export its local URL and publishable key, and set `FLUE_AUTH_MAIL_MODE=instant` together with `FLUE_E2E_SUPABASE=1`. This variant checks session persistence after reload and disabled recovery routes in place of the Mailpit steps. Both variants only accept loopback Supabase URLs. Use a local database dedicated to testing because fixture accounts and reviews may remain if a run stops before cleanup.

For [Vercel deployment](https://vercel.com/docs/frameworks/full-stack/nextjs), select the Next.js framework, set the environment variables for the intended scoped instance, and use a Node.js runtime supported by the locked dependencies. Apply and verify migrations before switching traffic. Check immediate signup and the absence of recovery links in instant mode, confirmation and password recovery in verified mode, two separate member sessions, staff roles, concurrent purchases in separate connections, and the health and privacy gates before public launch. No hosted deployment is created by local setup.
