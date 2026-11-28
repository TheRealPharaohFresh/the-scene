# The Scene 🎬🎵

## Connecting entertainment creatives

The Scene is an early-stage web app for adults in the entertainment industry. The current implementation includes account/profile flows, opt-in member discovery, rules-authorized matching and chat, community features, and a manually reviewed business/opportunity flow. It remains a prototype with significant safety, moderation, legal, browser-test, and production-readiness gaps.

## Current capabilities and limitations

- **Implemented:** core email/password auth, profile onboarding/view/edit, owner-only profile persistence, opt-in public profiles, discovery, member blocks/reports, rules-authorized matching/chat, community groups/events, and manually reviewed business listings. A local Cloud Functions v2 callable now handles admin review/dismiss actions and writes audit events. These features are not all production-tested or release-ready.
- **Not done:** comprehensive browser coverage, server-enforced block filtering for discovery, moderation/appeals, account deletion, reviewed legal/safety/support content, and production deployment. See [`ROADMAP.md`](./ROADMAP.md) for the phase-by-phase checklist and launch gates.
- Firebase email/password registration and login.
- Registration requires a self-attestation that the user is at least 18. This is **not** identity or age verification; launch remains blocked pending owner/legal approval.
- Firebase auth-state restore, profile-completion lookup, sign-out, and Firebase password-reset email flow.
- Profile create, view, and edit for nickname, gender option, entertainment category/roles, bio, optional entered city/selected US state or territory, portfolio/social URLs, and connection preferences.
- Profile URL input is normalized to HTTP(S); unsafe protocols are rejected. Profile saves validate ownership and bounded field lengths.
- Firestore is the primary profile store when configured. Firestore errors are shown instead of being presented as successful LocalStorage saves. LocalStorage is only a compatibility fallback when Firebase is not configured.
- Photos: members can add a main photo plus up to 5 extras (6 total) in Edit Profile. Images are resized in the browser (max 1280px, JPEG, under 1 MiB, EXIF stripped). Discover cards show a tap-through carousel with a fullscreen viewer, and profile pages show a gallery. Photos appear immediately (no review); members can report them. Storage rules allow only owner-created `users/<uid>/photos/*` files and signed-in reads. **Live uploads stay off until Storage is enabled (requires the Blaze plan) and `firebase deploy --only storage,firestore` is run.** Verified with emulator rules tests only; abandoned uploads may leave orphaned files.
- Private profiles (`profiles/{uid}`) are readable only by their owner. Members who opt in (a "Let other members find me in Discover" checkbox on the profile form) also get a `publicProfiles/{uid}` copy limited to nickname, category, roles, bio, city/state, and connection preferences. Rules require it to mirror the private profile, and any signed-in member can read it only while `discoverable` is true. Per-field sharing: the owner picks which of bio, city, looking-for, and portfolio/social links are shared (`shared` list on the public doc); unshared fields are written blank and the rules enforce this. Email and gender never leave the private profile. Profiles saved before discovery stay hidden until the owner re-saves and opts in.
- Discover (`/discover`) is the post-login landing screen: opted-in members appear as swipeable cards (drag, ♥/✕ buttons, or ←/→ keys) with a bottom bar for Discover, Community, My profile, and Log out. “View profile” on a card opens a detail page (`/members/:id`) with the member's shared fields, Like/Pass, Report, and Block. Likes/passes are saved privately in `swipes/{uid}/items/{targetId}` (owner-only) and swiped members are not shown again; mutual likes create a match (see below). Collapsible category, role, state, and looking-for filters, paged 12 at a time, with loading/empty/error/retry states. Blocked members are excluded client-side (blocks are private; enforcement is soft until a trusted backend exists). Relevance ranking is not implemented. Discover queries order by document ID and need no composite index; the looking-for filter and self-exclusion run in the client.
- Community (`/forum`, `/forum/threads/:id`, `/groups/:id`): open Q&A threads with replies, groups (anyone can join/leave; the owner cannot leave), group-only posts, and group events (music video, film shoot, etc.) with going/maybe/can't-go RSVPs. An event's exact address is in a separate `private/details` doc readable only by the host and members who RSVP “going”. Author names are verified against the author's profile by the rules. Members can report threads, replies, groups, events, and members (`reports`, write-only) and block members (`blocks/{uid}/items`). Reports are reviewed on the admin screen by owner-seeded admins. No edit, image upload, pagination beyond 25 threads/50 groups, or notifications yet.
- Mobile layout: the app is responsive and checked for no horizontal overflow on pages at 360×780 (Galaxy S25), 393×852 (iPhone 16), 402×874 (iPhone 17), 412×923 (Pixel 10), 440×956 (iPhone 17 Pro Max), and a 320×640 stress size. It uses `100dvh`, safe-area insets (`viewport-fit=cover`), 16px inputs (no iOS zoom), and 44px touch targets. These are emulated viewports, not real-device tests.
- Opportunities (`/opportunities`, `/business`, `/admin`): businesses (labels, agencies, studios, production companies) apply for an account; approved businesses post listings that stay hidden until reviewed. Members browse approved listings by category and can report them. Admins are users with an `admins/{uid}` document that **only the project owner can create in the Firebase console** (the rules deny all client writes), so there is no client-set admin flag. The `/admin` screen lists pending businesses, pending listings, and reports. Review/dismiss actions call the trusted Functions handler and are covered by emulator tests. No payments: listings are free until billing exists, and there is no applicant messaging yet.
- Premium (`/premium`): plan definitions and a feature-gate helper (`src/services/plans.ts`) plus an upgrade page. Billing is off (`BILLING_LIVE=false`): everyone is on Free and the button charges nothing. Real entitlements need a payment provider and a trusted backend (ROADMAP Phase 8).
- Legal (`/terms`, `/privacy`): draft pages linked from registration. **Placeholders for the support contact and deletion process must be filled in and a lawyer must review them before launch.**
- Matches and chat (`/matches`, `/chat/:matchId`): when two members have both liked each other, the second liker's client creates `matches/{uidA_uidB}` (ids sorted). **The Firestore rules, not a backend, verify both private swipes are likes and that neither member blocked the other**, so matches can't be forged. Members chat in real time in `matches/{id}/messages` (members only, 2000 chars, no edit/delete, sender verified). Unread state uses `matches/{id}/reads/{uid}`; the bottom nav shows an unread/new-match badge (in-app only). Caveats: a member who liked first sees the match the next time they open Chats, not instantly; there is no unmatch, image sharing, or message reporting UI beyond reporting/blocking the member. **Push/email notifications are not implemented** (they need Cloud Functions on Blaze). Conversations and subscriptions rules stay closed.
- Firebase Cloud Functions v2 is configured locally for admin moderation; no Functions backend, rules, indexes, or services have been deployed. Live billing remains disabled.
- No account deletion, complete community-guideline/support content, comprehensive moderation workflow, or production deployment is implemented.
- Capacitor is deferred.

See [`ROADMAP.md`](./ROADMAP.md) for the audited status matrix, phase gates, exact blockers, and owner actions.

## Local location discovery simulation

To try mock distance-based discovery, start the Vite development server with
`VITE_LOCATION_SIMULATION=true npm run dev` and open `/dev/location-discovery`.
The page uses fictional Atlanta-area profiles and the existing card's initials
placeholder. Choose a mock viewer, a distance radius, or disable that viewer's
sharing to explore the results. Distances are calculated from the mock
coordinates and sorted nearest first; opted-out profiles have no distance and
are excluded by radius filters. The setting is in-memory only.

The route is unavailable in production builds and is disabled by default.
No device location is requested and no data is sent to Firebase. Real consent,
location storage, protected distance queries, and geolocation remain planned.

## Stack

- React, TypeScript, Vite, React Router
- Firebase Authentication and Cloud Firestore
- Firebase Cloud Storage supports profile-photo flows under restrictive checked-in rules; live use still depends on approved project setup and deployment.
- The profile form uses a small local US state/territory list and a free-text city field to avoid bundling a global city database.
- Vitest covers focused profile validation, Auth/profile emulator flows, Firestore/Storage rules, and trusted moderation handlers against the Firestore emulator. Playwright covers core browser journeys against local emulators; real-device behavior, true offline operation, and live Firebase remain unverified.

## Local setup

Requirements: Node.js compatible with the installed Vite/Vitest versions and npm.

```bash
npm ci
npm ci --prefix functions
cp .env.example .env
npm run dev
```

Fill the Firebase client configuration values from an **owner-approved non-production Firebase project** before using live Authentication/Firestore. The app requires:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

`VITE_FIREBASE_STORAGE_BUCKET` and `VITE_FIREBASE_MESSAGING_SENDER_ID` are optional. `VITE_FIREBASE_MEASUREMENT_ID` is optional. `.env` is ignored by git; `.env.example` contains placeholders only. Do not put service-account credentials or other privileged secrets in Vite environment variables.

The Firebase owner must enable Email/Password Authentication and create the Firestore database in the selected project. The repository does not prove that Firebase services/rules are configured in any remote project.

The app's `/reset-password` route completes Firebase password-reset action links carrying `mode=resetPassword` and `oobCode`. Configure the Firebase Authentication password-reset email template to use this app as its action handler; the default Firebase-hosted handler will not automatically open this route. This project-specific setting has not been configured or verified remotely.

## Emulator workflow

The app can connect Auth and Firestore to local emulators when `VITE_USE_FIREBASE_EMULATORS=true`. The app also connects to the Storage emulator (port 9199) in that mode. Install/use the Firebase CLI separately; it is not a project dependency.

For local emulator use, install the Firebase CLI and a Java runtime required by the emulators. Set dummy client values in the ignored `.env` (never real production configuration), for example:

```dotenv
VITE_FIREBASE_API_KEY=demo-api-key
VITE_FIREBASE_AUTH_DOMAIN=localhost
VITE_FIREBASE_PROJECT_ID=demo-the-scene
VITE_FIREBASE_APP_ID=demo-app-id
VITE_USE_FIREBASE_EMULATORS=true
```

Install the Firebase CLI separately from the app dependencies:

```bash
npm install --global firebase-tools
```

In separate terminals for the web app and Auth/Firestore emulators:

```bash
firebase emulators:start --only auth,firestore --project demo-the-scene
npm run dev
```

To exercise admin moderation in the app, start the Functions emulator as well:

```bash
npm run build:functions
firebase emulators:start --only auth,firestore,functions --project demo-the-scene
npm run dev
```

`firebase.json` configures Auth on port `9099`, Firestore on port `8080`, Storage on port `9199`, and Functions on port `5001`; the Functions runtime target is Node.js 22. The checked-in Cloud Functions code is local-only and is not deployed. The Functions emulator uses `admins/{uid}` documents for authorization; App Check enforcement is not enabled because client App Check setup has not been approved/configured. Rule and function tests use the isolated `demo-the-scene` project ID and never target a production project:

```bash
npm run test:rules
npm run test:functions
```

The rules test suite uses Auth-mocked identities and checks owner-only profile access, profile validation, account self-attestation, denied direct moderation writes, and Storage rules. The Functions suite checks callable-handler authentication/admin authorization, request validation, moderation state changes, report dismissal, and audit records against the Firestore emulator. The Auth/profile suite exercises registration, attestation persistence, profile create/update/reload, sign-in/out, auth-state restore, and reset-email requests. Playwright covers registration/profile onboarding and reload, password-reset completion, login/network errors, protected-route access, and the 404 page against local emulators. These suites do not replace broader browser coverage or live Firebase verification.
Run the suites one at a time because they share emulator ports.

## Commands

```bash
npm run dev       # Start Vite development server
npm run build     # Type-check and create a production bundle
npm run lint      # Run ESLint
npm test          # Run focused Vitest unit tests
npm run test:rules # Run Firestore/Storage rules tests in local emulators
npm run test:functions # Test trusted moderation handlers in the Firestore emulator
npm run test:e2e # Run Chromium browser workflows against Auth/Firestore emulators
npm run build:functions # Type-check/build the Cloud Functions source locally
npm run test:auth  # Run Auth/profile integration tests in local emulators
npm run preview   # Preview the production bundle locally
```

The tests cover profile validation, Auth/profile emulator flows, Firestore/Storage rules, trusted moderation handlers, and the listed browser journeys. They do not replace broader UI, real-device, or production Firebase verification.

## Dependency audit

The non-forced `npm audit fix` updated semver-compatible packages; same-major overrides pin patched `@grpc/grpc-js` and `undici` versions required by the current Firebase SDK. At the last check, both `npm audit` and `npm --prefix functions audit` reported zero vulnerabilities. Re-run audits when dependencies change; a clean automated audit does not replace a broader security review.

## Data and security model in this repository

- `users/{uid}` stores the owner's account/profile identity fields and adult self-attestation; reads are owner-only. Attestation is user-supplied, not independently verified.
- `profiles/{uid}` stores the creative profile. Reads and writes are owner-only; Firestore rules bound fields and validate the current schema.
- Firestore rules protect private interactions and reports/blocks; admin review mutations are callable-only, and audit records are client-write-denied. Discovery block filtering itself remains client-side.
- `functions/src/index.ts` exposes an authenticated callable for admin review of pending businesses/listings and report dismissal. The handler checks `admins/{uid}` inside the Firestore transaction and writes a corresponding audit event; deploy only after explicit owner approval.
- Storage rules deny everything except the photo path `users/<uid>/photos/*`; they are not deployed until Storage is enabled.
- Profile completion is determined from the authenticated owner's Firestore profile document when Firebase is configured. UI route guards supplement backend rules; they are not security enforcement.
- `firestore.indexes.json` defines one composite index (`threads`: `groupId` + `createdAt` desc) for forum and group post lists. Deploy it with the rules; it takes a few minutes to build.

## Production change and rollback policy

No production rules, indexes, data, Firebase settings, billing, or services were changed for this work. Never deploy rules or enable Storage/billing without explicit owner approval and a successful non-production emulator review.

After approval, use an explicitly selected project and the approved Firebase CLI command, for example:

```bash
firebase deploy --only firestore:rules,firestore:indexes --project <approved-project-id>
```

Do not deploy the Storage rules until the owner enables Storage/Blaze. Before any production change, save the currently deployed rules/index configuration. If validation fails after an approved deployment, restore the last reviewed rules from version control and re-run non-production emulator checks; do not make emergency production edits without the project owner.

## Launch blockers

Before a public launch, the owner must approve the age-assurance approach, legal/privacy/safety content, support contact, retention and deletion policy, moderation and incident response, and the production Firebase configuration. The app already implements opt-in discovery, rules-authorized mutual matching and messaging, and basic reporting/blocking; remaining launch work includes broader browser testing, server-enforced discovery block filtering, moderation and deletion workflows, and reviewed legal/safety content. These repository features have not been approved or verified for production exposure.

### What remains, in order

1. Finish browser UI, reset-link, invalid-credential, offline/network, accessibility, and blocked-member discovery tests against the implemented flows.
2. Get owner/legal decisions on age assurance, privacy/terms/safety content, support, retention, account deletion, and whether media uploads or paid subscriptions are in scope.
3. Design and test server-enforced blocking, broader moderation, and account deletion. Keep Firebase rules restrictive; do not rely on client-only filtering.
4. For business expansion, design company membership/roles, substantive verification, and application privacy before adding applicant-management or recruitment access. Keep payments disabled until pricing, provider, backend configuration, and owner approval are settled.
5. Assess and resolve the remaining Firebase transitive dependency advisories, configure production monitoring/backups only after owner approval, and complete release review. Keep Capacitor deferred until the web product is release-ready.
