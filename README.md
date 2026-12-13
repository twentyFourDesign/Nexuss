# Nexuss

Nexuss maps family lineage, the places families moved between, and the history they lived through. *Connecting Nigeria's stories.*

This repository holds the app (iOS, Android and web from one codebase) and its Supabase backend.

## What is built (milestone 1: core)

| Area | What works |
| --- | --- |
| Accounts | Email sign-in with a 6-digit code. First sign-in creates the user's family tree and asks them to add themselves. |
| Family tree | Drawn tree with ancestors above and descendants below. Tap a person to open them, add a relative or re-centre the tree. |
| People | Add, edit and remove people. Dates can be just a year, or a month and year. Living or remembered. |
| Relatives | Add a parent, partner, child or sibling, as a new person or by linking someone already in the tree. The app blocks a third parent, duplicates and loops (someone becoming their own ancestor). |
| Records | Stories, milestones and documents, each with a date, place and the people in it. Each person has a life story built from their dates and records. |
| Archive | Search across records and people, filtered by type. |
| Offline | Everything is saved on the device first. Changes queue and sync when a connection returns, and the app shows what is waiting. |
| Desktop | On wide screens (900 px and up, mainly the web app) a sidebar replaces the bottom tabs. |
| Demo mode | "Explore a sample family" works without an account or a backend. |

### Milestone 2: family circle and photos

| Area | What works |
| --- | --- |
| Invites | Owners make an 8-character code (edit or view only, one use, 14 days) and share it by WhatsApp or SMS. Relatives enter it under "Join a family tree". |
| Roles | Owner, editor, viewer. Owners change roles and remove members; members can leave. A tree always keeps at least one owner. |
| This is me | After joining, a relative finds themselves in the tree and claims that person, or adds themselves. |
| Several trees | Someone in more than one family tree switches between them under You. |
| Photos | Choose or take a photo, caption it, date it and tag who is in it. Set a profile photo. Attach photos to stories and documents. A gallery for the whole family. |
| Offline photos | Photos are copied into the app first and uploaded when online; the app shows how many are waiting. On the web, photos need a connection. |

### Milestone 3: public Timeline, Country history and Memorable Dates

| Area | What works |
| --- | --- |
| Public Timeline | Share any story, milestone or document publicly. Names of living relatives are replaced with initials, always. Choose whether to show your name and allow comments, and link the post to a verified event from the same year. Others react, comment and report. Authors unshare any time. |
| Country history | Verified entries in seven categories (News, Dates, Events, Milestones, Government, Politics, People), a featured entry, and "who in your tree was alive then". |
| Memorable Dates | Fourteen subjects (Education, Politics, Health, Military, War, Heroes & Heroines, Tourism, Literature, Culture, Security, Big News, Sports, Economy, Science & Tech). Search by words, year range, subject and category. |
| Timelines | 14 named timelines in `data/history/timelines.json`: the Babangida and Abacha years, MKO, Kudirat and Simbiat Abiola, Bola Ige, Ladoke Akintola, Obafemi Awolowo, Muhammadu Buhari, Tunde Idiagbon, politics since 1999, scandals and corruption cases, tenure bids and transfers of power, and political killings. The seed adds a `timelines` column to `history_entries` and a public, read-only `history_timelines` table. In the app: Country history → Timelines, and each entry links to the timelines it belongs to. Entries say what courts decided; killings with no conviction are marked unsolved. |
| Today in History | Every day's verified dates, plus births and deaths in your own tree on that day. On phones, an optional daily message at a time you choose, for the subjects you follow. |
| Contributions | Anyone signed in suggests an entry with at least one source. It stays private until an admin approves it. Admins can ask for changes with a note; the contributor edits and resubmits. |
| Admin | Review queue with a checklist, approve, ask for changes or decline, feature on Country history, post entries directly, and act on reports. Make someone an admin by adding their user id to `app_admins` in Supabase. |

The history entries in the demo are sample content. Check each against a primary source before launch.

### Milestone 4: hints and oral history

| Area | What works |
| --- | --- |
| Matches between families | Finds people with the same family name and a similar first name, birth year and place in other families' trees, scored and labelled strong or possible. Only families who switch on "Let other families find our ancestors" are searched, and only people who have died are shown. |
| Ask to connect | Send a message to the other family. Their owner sees it under Hints and can let you view their tree; you then get a view-only invite code. |
| History hints | Events from Country history that each person lived through, with events in their own town first. Add their memory of it in one tap. |
| Save or dismiss | Hints can be saved or marked not relevant, shared by the whole family circle. |
| Oral history | Record an elder with guided questions (childhood, family, work and moving, culture and faith, history). Pause and resume, live level meter, listen back, title and language tag. Recordings save on the phone and upload later; each becomes a story in the archive with a player. |

Written transcripts are planned for a later release, once a speech service is chosen.

### Milestone 5: store and payments

| Area | What works |
| --- | --- |
| Store | Family tree posters, family books, ceremony programmes (funeral, wedding, naming) and reunion kits, with options and quantities. Prices in Naira, or US dollars for relatives abroad. Delivery anywhere in Nigeria. |
| Checkout | Paystack checkout (card, bank transfer, USSD). The server prices every order from its own product table; the app never decides the amount. |
| Confirmation | Paystack's webhook confirms payment; the app also checks when the buyer returns, in case the webhook is slow. Amount and currency must match the order, and a repeated webhook does nothing. |
| Plans | Free (up to 25 people, changeable in `app_settings`), Plus and Family, monthly or yearly. Paying adds time to the family tree's plan; nothing renews automatically. |
| Orders | Order history and status; unpaid orders can be paid later or cancelled. Admins mark orders delivered. |

All prices and delivery fees are placeholders in `supabase/migrations/20261216000000_store.sql`. Paystack does not take pounds, so diaspora prices are in US dollars.

#### Setting up Paystack

1. Deploy the functions: `npx supabase functions deploy paystack-init paystack-verify paystack-webhook` (the webhook is deployed without sign-in checks, set in `supabase/config.toml`; it checks Paystack's signature instead).
2. Set the secrets: `npx supabase secrets set PAYSTACK_SECRET_KEY=sk_... APP_URL=https://nexussapp.com`. When your Paystack dashboard gives you a webhook signing secret, also set `PAYSTACK_WEBHOOK_SECRET=whsec_...`.
3. In the Paystack dashboard, set the webhook URL to `https://<project>.supabase.co/functions/v1/paystack-webhook`.
4. Use test keys first. Switch to live keys only after a test payment shows as paid in the app.

### Milestone 6: organization accounts

| Area | What works |
| --- | --- |
| Types | Corporate, Social (clubs, associations, alumni, age grades), NGO and Government. Anyone signed in can create a page. |
| Verification | Corporate: CAC RC number and certificate. NGO: CAC trustees number and certificate. Government: an official .gov.ng email. Social: a letter and two officers. Documents go to a private bucket only the owner and admins can open. Admins verify, ask for more or decline with a note. Changing the name or legal details of a verified page sends it back for checking. |
| Public page | Verified pages are public, with the organization's history as a timeline, followers and a Follow button. Unverified pages are visible only to their team. |
| Posts | Memorable dates, milestones and announcements. Contributors write drafts; editors and owners publish. A published memorable date can be suggested to Memorable Dates, where it goes through normal admin review, credited to the organization. |
| Team | Owner, editor, contributor; team codes like family invites; an organization always keeps an owner. |
| Privacy | Organizations are never members of a family tree, so they cannot see any. Who follows an organization is private. |

### Milestone 7: history data (Today in History)

| Part | What it does |
| --- | --- |
| Dataset | 247 Nigerian events from 1 January 1900 to January 2026 in `data/history/nigeria-1900.json`: politics and government, the Civil War, state creation, heroes' births and deaths, literature, sport, science, the economy, health, education, culture and tourism. Every event names its sources (300 in `data/history/sources.json`, from Wikipedia, the Central Bank of Nigeria, UNESCO, the UN, the State House, the WHO, NobelPrize.org, Amnesty International, Human Rights Watch, Hansard, the US Department of Justice, university and news archives). 195 events have two or more sources; 172 days of the year have at least one event. |
| Seed | `scripts/build-history.mjs` checks the data and writes `supabase/migrations/20261218000000_history_seed.sql` and `apps/mobile/src/lib/historyData.ts`. Seeded rows are approved, carry a `seed_key` and update in place when the seed runs again. Run `npm run history` after editing the JSON; `npm run history:check` fails if the generated files are stale. |
| Timelines | 14 named timelines in `data/history/timelines.json`: the Babangida and Abacha years, MKO, Kudirat and Simbiat Abiola, Bola Ige, Ladoke Akintola, Obafemi Awolowo, Muhammadu Buhari, Tunde Idiagbon, politics since 1999, scandals and corruption cases, tenure bids and transfers of power, and political killings. The seed adds a `timelines` column to `history_entries` and a public, read-only `history_timelines` table. In the app: Country history → Timelines, and each entry links to the timelines it belongs to. Entries say what courts decided; killings with no conviction are marked unsolved. |
| Today in History | Notifications and the Today screen read these entries by day of the year. The day's headline is a featured event, then big national news, then the newest; yearly observances (Independence Day, Democracy Day, Armed Forces Remembrance Day) come last. Demo mode uses the same data. |

Files are stored in a private Supabase Storage bucket, `media`, under `<tree id>/<media id>.<ext>`. Only members of that tree can open them, through links that expire after an hour.

## Brand: icons and splash

| Part | What it does |
| --- | --- |
| App icons | Built from the master logo in `apps/mobile/assets/brand/` by `python3 scripts/make-brand-assets.py`. iOS gets light, dark and tinted icons; Android an adaptive icon (parchment with faint bronze rings behind the mark) plus a monochrome layer for themed icons; a white notification icon; a parchment favicon. Rerun the script after changing the master logo; never edit the outputs. |
| Splash | The native splash is the NEXUSS lockup on parchment. The app then plays a two-second launch (`components/BrandSplash.tsx`): the logo lifts, a bronze ripple spreads from the core, and "Connecting Nigeria's Stories" and "Lineage · Culture · Milestones · History" appear. It is skipped when the phone has reduced motion turned on. |
| Welcome tour | Six pages on first launch (`app/welcome.tsx`, text in `lib/welcome.ts`): what Nexuss is, the family tree, stories and voices, Country history, Today in History, and getting started. It can be replayed from the start screen and from You → About Nexuss. |
| Feature icons | `components/BrandIcon.tsx`: duotone icons in the mark's style (round bronze strokes with one emerald core) for the tour, the start screen and feature cards. Small stroke icons for buttons stay in `components/icons.ts`. |

## Status

All seven milestones are built. Before launch: connect Supabase and Paystack (below), have an editor read the history seed (the events with a single source are listed by `npm run history`), set real prices, and test on real phones with `npx expo run:ios` / `run:android` or an EAS development build.

## Layout

```
apps/mobile/            Expo app (expo-router), runs on iOS, Android and web
  src/app/              Screens. (auth) = sign-in, (app) = signed-in area, (app)/(tabs) = Home, Tree, Archive, You
  src/components/       Shared UI, built on the Nexuss brand (Emerald, Bronze, Parchment; Outfit and Lora)
  src/lib/              Data model, local store, sync, tree layout, date and family rules
supabase/migrations/    Database schema with row level security
supabase/tests/         Access-rule tests that run the schema on an in-memory Postgres
```

## Run it

Requires Node 20 or later.

```sh
cd apps/mobile
npm install
npx expo start          # press w for web, or scan the QR code with Expo Go
```

Without Supabase keys the app runs in demo mode only.

## Connect Supabase

1. Create a Supabase project.
2. Run `supabase/migrations/20261212000000_core.sql` in the SQL editor, or `npx supabase db push` with the Supabase CLI.
3. In **Authentication > Email Templates > Magic Link**, include the code so users can type it: `Your Nexuss code is {{ .Token }}`.
4. Copy `apps/mobile/.env.example` to `apps/mobile/.env.local` and fill in the project URL and **publishable** key. Never use the secret key in the app.
5. Restart `npx expo start`.

## Checks

```sh
cd apps/mobile
npm test                # tree layout, family rules, dates and sync rules
npm run typecheck
npx expo lint
npm run build:web       # web build into apps/mobile/dist

cd ../..
npm install && npm run test:db   # database access rules (one file per milestone)
npm run history:check            # history seed is valid and up to date
```

## How sync works

- Every row has a client-made id, so people and records can be created offline.
- Each change is applied on the device and added to an outbox. A newer edit to the same row replaces the queued one.
- Sync sends the outbox (people first, then relationships, then records), then pulls everything changed on the server since the last pull.
- The server stamps `updated_at` and `created_by`. Deletes are soft (`deleted_at`), so other devices learn about them.
- A row with unsent local changes is never overwritten by a pull. Otherwise the newest server copy wins.

## Access rules

Members of a tree can read it. Owners and editors can write; viewers cannot. Nobody outside a tree can see or change it, and people cannot be linked across trees. `npm run test:db` checks each of these.

## Building for the stores

Use EAS: `npx eas-cli@latest build --platform all`. Bundle id: `com.nexussapp.app`.
