# Online Mode store release readiness

Checklist for shipping FizzBuzz Online (Single Player) on the App Store and Google Play. Values below come from this client repo on `feat/single-online`, plus the matching `fizzbuzz-server` `feat/single-online` docs where this repo does not host the public pages or the moderation runbook.

Do not invent production URLs, demo passwords, or Apple/Google credentials. Fill every `[TODO: ...]` before submitting.

Online Mode uses **Google, Apple, and Email** accounts only. There is no guest or anonymous online play (`utils/supabaseAuth.ts` rejects `user.is_anonymous`).

---

## 0. Guideline 1.4.3 wording audit (online)

Apple Guideline 1.4.3: apps should not encourage consumption of tobacco and vape products, illegal drugs, or excessive amounts of alcohol.

### What was inspected

Online hub and auth (`app/single/*`, `components/online-hub/*`, `components/AuthForm.tsx`, Settings account rows).
Shared match screens used by online matches (`app/chart.tsx`, `app/game.tsx`, `app/podium.tsx`, `components/CardDock.tsx`, `components/CardAnnouncementPopup.tsx`, `components/SpecialtyCard.tsx`).
Party Mode safe positioning in `components/AgeGateModal.tsx`: Party Mode is **“ALL AGES & SOBER FRIENDLY. Games, trivia, and group fun!”** Drinking Mode is **“21+ ONLY.”**

### Findings and edits in this change

Online hub, sign-in, matchmaking, friends, report/block, and account-deletion copy had **no** alcohol encouragement.

Online **stats** labeled the `drinks_taken` field **DRINKS**. That is now **PENALTIES**. The database column name is unchanged.

Online matches reuse the party resolution UI. Before this change that UI showed **DRINK UP!**, **NX DRINKS PENALTY**, Shield **drink penalty** copy, a beer-can Lottie, and a beer-opening sound. Online matches (`matchKind === "online"`) now use:

| Surface | Online copy |
| --- | --- |
| Resolution header | `PENALTY!` |
| Stacked loss | `NX PENALTY` |
| Shield pass | `PASS PENALTY` / `PASS NX PENALTY` |
| Shield prompt | `Select a player to receive your penalty:` |
| Shield card | `NEGATE YOUR PENALTY AND PASS IT TO ANOTHER PLAYER` |
| Beer Lottie / beer sound | Hidden / not played |

Party and Drinking Mode keep the existing drink copy. Tests: `utils/penaltyCopy.test.ts`.

### Remaining listing risk (whole app, not only online)

The same binary still contains **Drinking Mode** (age-gated 21+) and Party Mode match screens that still say **DRINK UP!** and show beer art. Age rating is for the **whole app**. See section 1.3.

---

## 1. App Store Connect Age Rating Questionnaire

Answer for the **submitted binary**, which includes Party Mode, optional Drinking Mode, and Online Mode.

Confirm the live questionnaire labels in App Store Connect before submitting; Apple revises question text.

### 1.1 Online play, strangers, and communication

| Question / topic | Recommended answer | Why (this repo) |
| --- | --- | --- |
| Online play / multiplayer | **Yes** | Single Player matchmaking joins strangers (`joinOrCreate("online")` on the server; client `app/single/matchmaking.tsx`). |
| Play with strangers | **Yes** | Matchmaking is not friends-only. Friends list is separate. |
| Free-text chat | **No** | No chat UI, no chat SDK. Report notes are a moderation form, max 500 characters, not shown to other players (`REPORT_NOTE_MAX_LENGTH` in `utils/moderation.ts`). |
| Voice chat | **No** | No microphone / voice dependency in `package.json`. |
| Video chat | **No** | No camera / video dependency. |
| Social feed / public posts | **No** | Hub shows friends, presence, and stats. No feed. |
| User-generated content | **Yes, limited** | Display names (3–16 characters) and optional report notes to moderators. |

### 1.2 User-generated display names

- Players pick a display name at online onboarding (`components/online-hub/DisplayNameOnboardingModal.tsx`).
- Rules: 3–16 characters, letters, numbers, spaces, basic punctuation (`utils/displayName.ts`).
- Server validation path: `POST /api/display-name/validate`. Rejected names show `That display name isn't allowed. Please pick another.` without repeating the blocked word.
- Rename cooldown: 7 days.
- Other players see the display name. A blocked account is masked on this device as **`Blocked player`** (`BLOCKED_PLAYER_NAME`).

Questionnaire: if asked whether users can create profiles or share a name others can see, answer **Yes**. If asked whether that content is moderated, answer **Yes** (server filter + report/block). There is no public profile page or photo upload.

### 1.3 Alcohol references — 18+ frequent/intense vs 12+ infrequent/mild

**Conflict:** Apple treats **frequent or intense** alcohol references as a high age rating (commonly **17+ / 18+** depending on the current questionnaire). **Infrequent or mild** references can land at **12+**. This app currently cannot honestly claim “no alcohol”:

- Drinking Mode is a first-class toggle, 21+ gated, beer icon, copy “High-energy drinking challenges”.
- Party Mode match resolution still uses **DRINK UP!**, drink Shield copy, beer Lottie, and beer sound.
- Online Mode, after this change, uses **penalty / score** wording and does not show beer art.

**Recommended answers**

1. Alcohol, Tobacco, or Drug Use or References: **Yes**.
2. Frequency / intensity: **Frequent/Intense** if Drinking Mode and Party Mode drink UI ship in the same binary. That is the honest answer and will push the rating up (17+ / 18+ band).
3. Do **not** answer Infrequent/Mild or None while Drinking Mode and Party Mode **DRINK UP!** remain. That would under-report the binary.
4. Target **12+** only if the submitted binary’s alcohol references are actually infrequent/mild. That requires product choices outside this online copy pass, for example: ship Party + Online with sober match copy, keep Drinking Mode off the store binary or behind a stronger gate, and keep screenshots free of beer art. `docs/marketing-strategy.md` already recommends Party Mode listing assets and a 12+ rating, with Drinking Mode as an in-app toggle.

**Copy / app choices that keep Online Mode compliant with 1.4.3**

- Keep online resolution on **PENALTY!** / **PENALTIES**, never **DRINK UP!**
- Do not add online prompts to drink, take a shot, or finish a drink.
- Keep online stats on **PENALTIES**.
- Store screenshots and preview videos for the online listing should show penalty/score UI, not beer art.
- In-app Party Mode age-gate text already says Party Mode is sober-friendly; Party match screens still contradict that until those screens are updated.

### 1.4 Social features, UGC, and the no age-gate decision

Online Mode has **no dedicated age gate**. The birth-year keypad on Mode Select (`components/AgeGateModal.tsx`) runs only when `gameMode === null` or Drinking Mode is selected without `ageVerified`. After Party Mode is chosen, **SINGLE PLAYER** opens sign-in / the online hub with no second age check.

**Decision documented here:** Online Mode does not add an age gate in this release. Reasons:

- No chat, voice, video, or social feed.
- Display names are length-limited and server-filtered.
- Report and block are in-app.
- Accounts require Google, Apple, or Email (those providers have their own age rules).

**Risk:** App Review or Google Play may still treat online play with strangers + user-generated names as social UGC and ask for an age gate, especially if the binary is rated 12+ while Drinking Mode exists.

**Mitigation now**

- Review notes (section 3) state there is no chat/voice/video.
- Report/block and display-name moderation are demonstrable.
- Support email is in Settings.

**Fallback if review requests an age gate**

- Add an online-only age screen before `/single` sign-in (reuse the existing birth-year keypad).
- Deny under-age users Online Mode and send them to Party Mode, matching `AgeGateDenied`’s **PLAY PARTY MODE** path.
- Record the minimum age in the privacy policy and store listing.

### 1.5 Other questionnaire items (typical)

| Topic | Answer |
| --- | --- |
| Cartoon / fantasy violence | None (mini-games are arcade/trivia; no combat depiction required for online) |
| Realistic violence | None |
| Sexual content / nudity | None |
| Horror | None |
| Profanity | Infrequent/Mild only if display names can contain rude words that slip the filter; otherwise None. Filter is server-side. |
| Simulated gambling | **Yes, mild** if the betting round (coin wager / pot) is considered simulated gambling. Confirm against the live question. Betting uses in-match coins, not real money (`components/BettingRound.tsx`). |
| Unrestricted web access | No in-app browser for arbitrary URLs. Privacy and account-deletion links open the configured legal pages. Support opens `mailto:`. |
| Contests | No real-money contests |

---

## 2. Apple Privacy Labels and Google Play Data safety

Verify against the live forms. Data below is what the **client** collects or displays. Server storage is described in `fizzbuzz-server` `docs/privacy-policy.md`.

### 2.1 Data collected and linked to the user

| Data | Collected? | Linked to user? | Purpose | Where |
| --- | --- | --- | --- | --- |
| Name | Yes | Yes | Account | Google / Apple / email signup; Apple full name on first Sign in with Apple |
| Email | Yes | Yes | Account, password reset | Supabase Auth |
| User ID | Yes | Yes | Account, matchmaking, friends | Supabase `user.id` |
| Display name | Yes | Yes | Online identity | `profiles.display_name` |
| Gameplay / match history / stats | Yes | Yes | Online play | `games_played`, `wins`, `drinks_taken`, `best_win_streak`; shared match history |
| Reports | Yes | Yes | Moderation | `POST /api/online/reports` (reason + optional note) |
| Blocks | Yes | Yes | Safety / matchmaking | `GET/POST/DELETE /api/online/blocks` |
| Friends | Yes | Yes | Social graph | friendships in Supabase |
| Coarse presence | Yes | Yes | Friends list | online / away status |

Apple / Google provider IDs are held by Supabase Auth. The app does not store Google or Apple passwords.

### 2.2 Data **not** collected (verify before submit)

Checked in this repo’s `package.json`, `app.json`, and online client code:

| Category | Status |
| --- | --- |
| Voice / microphone | Not collected. No mic permission in `app.json`. |
| Video / camera | Not collected. No camera permission. |
| Free-text chat | Not collected. |
| Precise location | Not collected. No location permission. |
| Contacts | Not collected. |
| Photos | Not collected. |
| Advertising / tracking SDKs | **None** in `package.json` (no AdMob, Facebook, Segment, Amplitude, Firebase Analytics, Sentry, etc.). |
| Tracking (ATT) | No `NSUserTrackingUsageDescription`. Do not add ATT unless a tracker is added. |
| Payment / purchase history | No IAP in this client. |
| Health | Not collected. |
| Browsing history | Not collected. |

`ITSAppUsesNonExemptEncryption` is `false` in `app.json`.

Third parties that **do** process account data: **Supabase Auth** (sessions) and **Google / Apple** sign-in. Declare those as service providers, not as tracking.

### 2.3 Retention and deletion

Public pages (server):

- Privacy: path **`/privacy`**
- Account deletion: path **`/account-deletion`**

Client resolution (`utils/accountDeletion.ts`):

- `EXPO_PUBLIC_PRIVACY_URL` if set, otherwise `${server HTTP origin}/privacy`
- `EXPO_PUBLIC_ACCOUNT_DELETION_URL` if set, otherwise `${server HTTP origin}/account-deletion`
- Production server origin comes from `EXPO_PUBLIC_SERVER_URL` (see `.env.example`)

**In-app deletion (required by Apple):** Settings → **Delete account** → confirm **DELETE MY ACCOUNT**. Implemented in `components/SettingsAccountSection.tsx` and `components/DeleteAccountSheet.tsx`. Calls `DELETE /api/account`.

**Web deletion URL (required by Google Play, and used in App Store privacy):** `[TODO: production https URL for /account-deletion]`

**Privacy policy URL:** `[TODO: production https URL for /privacy]`

Deletion behavior (client copy + server docs):

- Deletes account, display name, stats, reports the user sent, blocks, friendships
- Shared match history is anonymized; other players see **Deleted player**
- Sign in with Apple tokens are revoked when the server has Apple revocation configured
- Local session is signed out

Support email for deletion without the app: **`support@fizzbuzz.app`** unless `EXPO_PUBLIC_SUPPORT_EMAIL` overrides it (`DEFAULT_SUPPORT_EMAIL` in `utils/moderation.ts`; server `SUPPORT_EMAIL` defaults to the same address).

### 2.4 Suggested Apple Nutrition Label summary

- **Contact Info:** Name, Email — linked, App Functionality
- **Identifiers:** User ID — linked, App Functionality
- **User Content:** Display name, report notes — linked, App Functionality
- **Usage Data / Gameplay:** product interaction / gameplay — linked, App Functionality
- **Diagnostics:** none collected by this client
- Tracking: **No**

### 2.5 Suggested Google Play Data safety summary

- Collects personal info (name, email, user IDs) — required for online account
- Collects app activity (gameplay stats, match history)
- Collects other user-generated content (display name, reports/blocks)
- Encrypted in transit: **Yes** for production `wss://` / `https://` (`EXPO_PUBLIC_SERVER_URL`). Local `__DEV__` may use `ws://` LAN.
- Users can request deletion: **Yes**, in-app and via `/account-deletion`
- Data sold: **No**
- Data used for advertising: **No**

---

## 3. App Review notes (copy-paste)

Replace every `[TODO: ...]`. Do not submit with placeholder credentials.

```
FizzBuzz Online — review notes

This build includes Party Mode (local rooms) and Single Player / Online Mode.
Online Mode requires an account. There is no guest mode.

SIGN IN
1. Launch the app. If Mode Select asks Party Mode vs Drinking Mode, choose Party Mode.
2. Tap SINGLE PLAYER.
3. Sign in with one of:
   - Sign in with Google
   - Sign in with Apple (iOS only)
   - CREATE ACCOUNT WITH EMAIL, or Log in with email
4. If this is a new account, confirm the email if prompted, then pick a display name (3–16 characters) and save.

Demo account (email + password) for reviewers:
  Email: [TODO: reviewer demo email]
  Password: [TODO: reviewer demo password]
  Display name: [TODO: reviewer display name]
The demo account must already exist on the production Supabase project and must be able to reach the production game server.

ONLINE PLAY
- After sign-in you land on the Single Player hub.
- PLAY starts matchmaking with other online players (strangers allowed).
- There is no text chat, voice chat, video chat, or social feed.
- Other players appear by display name only.

REPORT AND BLOCK
1. During an online match, open a player’s card or results row and tap the ⋯ control.
2. REPORT: pick Offensive name, Cheating, Harassment, or Other. Optional note, max 500 characters. Submit. Confirmation: “Thanks. Your report was sent.”
3. BLOCK: confirm BLOCK. That player’s name is shown as “Blocked player” on this device. Matchmaking tries to avoid rematching blocked players.
4. UNBLOCK from the same ⋯ menu.
5. If an account receives reports from 3 or more distinct players in 24 hours, the server applies a 1-hour matchmaking cooldown. The client shows “You're on a short cooldown”.

DELETE ACCOUNT
1. Open Settings (gear).
2. Tap Delete account.
3. Read the explanation: account, display name, stats, reports, and blocks are deleted; shared match history is anonymized.
4. Tap DELETE MY ACCOUNT and confirm.
5. The session ends. Online screens return to sign-in.
Settings also links Privacy Policy and Account Deletion.

SUPPORT
Settings → Support / Contact opens mailto:support@fizzbuzz.app
(or EXPO_PUBLIC_SUPPORT_EMAIL if that production override is set).

PRIVACY / DELETION URLS
Privacy: [TODO: https://<production-host>/privacy]
Account deletion: [TODO: https://<production-host>/account-deletion]

AGE / ALCOHOL
Online Mode uses penalty and score wording, not drinking prompts.
The same app still contains optional Drinking Mode behind a 21+ birth-year check on Mode Select.
Online Mode itself has no separate age gate. There is no chat.

CONTACT FOR REVIEW QUESTIONS
[TODO: reviewer contact name]
support@fizzbuzz.app
```

Google Play Console can use the same steps. Add the Play package name `com.jimmydla.fizzbuzz`.

---

## 4. Google Play Content Rating and UGC declaration

### 4.1 IARC / content rating (typical answers)

| Topic | Answer |
| --- | --- |
| Violence | No realistic violence |
| Sexuality | No |
| Language | Users can enter display names; filter + report |
| Controlled substances | **Yes — alcohol references** if Drinking Mode / Party drink UI ship in the binary. Online Mode itself uses penalty wording. |
| Miscellaneous: online interaction | **Yes**, users can interact with strangers |
| Shares user info | Display names visible to other players in a match |
| Digital purchases | No (unless IAP is added later) |

Expect a Teen / Mature result if alcohol is declared frequent. Align the Play rating with the Apple rating.

### 4.2 User-generated content declaration

Declare **Yes**, the app contains UGC / user interaction:

- Display names visible to other players
- Friends list
- Reports (notes go to moderators, not to a public feed)
- No public feed, no chat

**In-app reporting:** Yes. Reasons: Offensive name, Cheating, Harassment, Other. Rate limit copy: “You've sent several reports recently. Please wait a bit and try again.”

**In-app blocking:** Yes. Masked name: `Blocked player`.

**Moderation process and SLA**

`docs/moderation-runbook.md` is **not in this client repo**. It lives in **`fizzbuzz-server`** at `docs/moderation-runbook.md` on `feat/single-online`.

From that runbook:

- Reports land in Supabase `public.reports` with status `open`.
- Reviewer: project owner or a designated moderator with Supabase dashboard access.
- Target SLA: **24 hours** from `created_at`.
- After review, status becomes `reviewed`, `actioned`, or `dismissed`.
- Automatic holding action: 3+ distinct reporters in 24 hours → **1-hour** join cooldown (`REPORT_COOLDOWN`). This is not a ban.
- Manual bans: `public.bans` (ON-8).
- Client report rate limits (server defaults): 5 / 10 minutes and 20 / 24 hours per reporter.

**Account deletion and privacy links for Play**

- In-app: Settings → Delete account
- Web deletion: `[TODO: https://<production-host>/account-deletion]` (path `/account-deletion`)
- Privacy policy: `[TODO: https://<production-host>/privacy]` (path `/privacy`)

Play requires a working web deletion URL that does not force a reinstall.

---

## 5. `app.json` / Expo / EAS config verification

Verified on this branch. No secret values belong in git.

### 5.1 Present and correct

| Item | State |
| --- | --- |
| App name / slug | `fizzbuzz` |
| iOS bundle id | `com.jimmydla.fizzbuzz` |
| Android package | `com.jimmydla.fizzbuzz` |
| Custom URL scheme | `fizzbuzz` (`app.json`); `app.config.ts` appends Google reversed client-id schemes when env is set |
| Sign in with Apple | `ios.usesAppleSignIn: true` |
| Apple plugin | `expo-apple-authentication` in `plugins` |
| Secure session storage | `expo-secure-store` plugin |
| Google Sign-In | `expo-auth-session` + `expo-web-browser`; **not** the native Google Sign-In plugin. Redirect is `com.googleusercontent.apps.<id>:/oauth2redirect/google` (`utils/googleAuthRequest.js`) |
| Google client IDs | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` / `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` (`.env.example`). Web client id is unused for native sign-in. |
| EAS project | `extra.eas.projectId` `ee823a67-8966-443d-af14-6df09f5e630a`, owner `jimmydla` |
| Encryption export | `ITSAppUsesNonExemptEncryption: false` |
| Dev client | `expo-dev-client`; Expo Go is not supported |

`app.config.ts` **throws at config evaluation** if neither Google client id is set (`googleUrlSchemes`). Preview/production EAS builds must have those env vars.

### 5.2 Not configured in Expo (document, do not invent)

| Item | State | Action |
| --- | --- | --- |
| `ios.associatedDomains` | **Absent** | Add only after a real HTTPS host exists, e.g. `applinks:[TODO: production host]`. Not required for Google installed-app redirects. |
| Android `intentFilters` | **Absent** | Expo still registers the `fizzbuzz` scheme. Add App Links only with a verified host. |
| Password-reset deep link | Client calls `resetPasswordForEmail(email)` **without** `redirectTo`. Route `app/single/reset-password.tsx` exists. | `[TODO: set Supabase Site URL / redirect allow-list to fizzbuzz://single/reset-password or the production HTTPS callback, then pass redirectTo]` |
| Google URL schemes in committed `app.json` | Not hardcoded (correct). Injected at prebuild from env. | Rebuild native apps after changing client IDs (`npx expo prebuild --clean`). A Metro reload is not enough. |
| Apple Sign In capability | Expo flag + plugin are set. | `[TODO: enable Sign in with Apple on App ID com.jimmydla.fizzbuzz in Apple Developer; confirm the capability on the provisioning profile]` |
| Apple token revocation | Client sends `appleRefreshToken` on delete when present. | Server needs `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (`fizzbuzz-server` `.env.example`). |
| Production API URL | Not in `app.json`. | `[TODO: set EXPO_PUBLIC_SERVER_URL to the production wss/https origin for preview and production EAS builds]` |
| Production Supabase | Not in `app.json`. | `[TODO: EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY for the production project]` |
| Legal URL overrides | Optional. | Set `EXPO_PUBLIC_PRIVACY_URL` and `EXPO_PUBLIC_ACCOUNT_DELETION_URL` if the public pages are not on the game-server origin. |
| Support email override | Optional. Default `support@fizzbuzz.app`. | Confirm that mailbox is monitored before store submit. |
| `eas.json` submit | `submit.production` is `{}`. | `[TODO: App Store Connect app id / Apple team, Play service account]` |

No `app.config.js`. Dynamic config is `app.config.ts`.

### 5.3 Auth providers by platform

- iOS sign-in screen: Google, then Apple, then email (`visibleProviders("ios")`).
- Android: Google and email. Apple is hidden (`showsAppleSignIn("android")` is false).

---

## 6. Pre-submit checklist

- [ ] Guideline 1.4.3 online copy verified on a device (resolution shows **PENALTY!**, stats show **PENALTIES**)
- [ ] Age rating answers match the **whole** binary, including Drinking Mode
- [ ] Privacy labels / Data safety match section 2
- [ ] Production `/privacy` and `/account-deletion` URLs load over HTTPS
- [ ] In-app Delete Account works on a throwaway production account
- [ ] Report and Block work; blocked name shows as `Blocked player`
- [ ] Reviewer demo account works on production (section 3 TODOs filled)
- [ ] Support mailbox `support@fizzbuzz.app` (or override) is monitored
- [ ] EAS production env: Supabase, Google client IDs, `EXPO_PUBLIC_SERVER_URL`
- [ ] Apple: Sign in with Apple capability, privacy policy URL, age rating, review notes
- [ ] Google Play: Data safety, content rating, UGC declaration, deletion URL
- [ ] Screenshots do not show beer art for an Online / 12+ listing
- [ ] CI on the release commit: `npm ci`, `npx tsc --noEmit`, `npm run lint`, `npm test`

---

## 7. Source index

| Topic | Location |
| --- | --- |
| Support email default | `utils/moderation.ts` `DEFAULT_SUPPORT_EMAIL` |
| Privacy / deletion paths | `utils/accountDeletion.ts` `PRIVACY_PATH`, `ACCOUNT_DELETION_PATH` |
| Delete account copy | `DELETE_ACCOUNT_EXPLANATION` |
| Report / block API | `utils/moderation.ts` |
| Blocked name mask | `BLOCKED_PLAYER_NAME` = `Blocked player` |
| Report cooldown UI | `utils/onlineEdgeCases.ts` |
| Display names | `utils/displayName.ts` |
| No guest mode | `utils/supabaseAuth.ts` |
| Google schemes | `app.config.ts`, `utils/googleAuthRequest.js` |
| Env template | `.env.example` |
| Server privacy / deletion / moderation | `fizzbuzz-server` `docs/privacy-policy.md`, `docs/account-deletion.md`, `docs/moderation-runbook.md` |
