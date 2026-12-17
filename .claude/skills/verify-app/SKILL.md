---
name: verify-app
description: >-
  Runs the DC Vault mobile app (iOS simulator or Android emulator) and/or the website on the local
  stack, clicks through new or changed behavior as seeded QA test accounts, and collects evidence
  (screen recordings, screenshots, a REPORT.md) for the user to review. Use when the user asks to
  verify, validate, QA, demo, click through, or "show me" a change in the app or website, or
  invokes /verify-app.
---

# Verify app

Prove a change works in the real app or website, and leave evidence the user can review without
re-running anything. Unit tests are not enough. If something was not exercised, say so.

Everything here is **local**: local MySQL, backend on :8080, Metro on :8081, QA accounts that exist
only in the local database. Never point any of it at production.

The skill lives in the dcvault repo at `dcvault/.claude/skills/verify-app` (the workspace root's
`.claude/skills/verify-app` is a symlink to it). Paths below are relative to the workspace, the
folder that holds `dcvault/` and `polevaultapp/`. Set `SKILL` to the skill's absolute path first:

```bash
SKILL="$(cd <workspace>/dcvault/.claude/skills/verify-app && pwd -P)"
```

The scripts find the repos and `qa-evidence/` from their own location (`scripts/paths.sh`).

## 0. Requirements

- **Mobile (iOS) needs the Claude Desktop app** (Code tab, local session) for its iOS simulator panel.
  That panel is how you tap, type, and scroll. If you have no simulator tools (for example, you're
  running in the VS Code extension or the terminal), say so up front. You can still launch the app,
  record, and screenshot with `ios.sh`, but the user must do the tapping, or you stop at the
  launch screen. Do not install Maestro, idb, or other drivers. The user decided against them.
- **Android:** Desktop has no Android panel yet. Use computer use on the Emulator window to tap,
  and `android.sh` for launch, recording, and screenshots. If computer use is unavailable, report
  Android as not checked. Check whether Desktop has added an Android emulator panel since this skill
  was written, and prefer it if so.
- **Website:** Playwright (`$SKILL/web`, `playwright-core` driving the installed Google Chrome).
  Node 24. It records video on its own, without screen control. `web/node_modules` is gitignored.
  If it's missing (fresh clone), run this once. It doesn't download any browser and doesn't touch
  dcvault's own dependencies:
  `cd $SKILL/web && nvm use && npm ci && npx playwright-core install ffmpeg`

## 1. Plan before touching anything

1. Work out what changed: `git -C dcvault diff master...HEAD --stat` and the same for
   `polevaultapp`, plus uncommitted changes. Read the changed screens or routes.
2. Pick the surfaces. Mobile UI changes → iOS (and Android if the change is platform-specific or
   the user asks). `client/` changes → website. Backend-only changes → whichever surface shows the
   effect.
3. Write a short test plan: the happy path, then the edge cases the change is about (wrong role,
   empty state, limits, errors), each as *account → actions → expected result*. Include a negative
   check for permission changes: the account that should **not** see or do the thing.
4. Light and dark mode: for any mobile UI change, plan to screenshot the changed screens in both
   (`polevaultapp/DCVault/AGENTS.md` requires both).

If the expected behavior is unclear, ask the user before running. Do not guess what "correct" looks like.

## 2. Start the stack and seed accounts

```bash
$SKILL/scripts/stack.sh start          # backend (Node 16) + Metro (Node 24); reuses anything already running
$SKILL/scripts/stack.sh status
$SKILL/scripts/stack.sh reload         # reload every app connected to Metro (same as pressing r)
$SKILL/scripts/stack.sh build-web      # only if client/react changed (the bundle is gitignored)
cd dcvault && nvm use && node server/db/seedQaAccounts.js   # create or reset QA accounts
```

QA accounts (password `qa-local-pass-1`, or `QA_PASSWORD` if set when seeding):

| Key | Email | Roles | Notes |
| --- | --- | --- | --- |
| athlete | qa-athlete@dcvault.test | Base | Athlete profile + Athletes row |
| coach | qa-coach@dcvault.test | Base, Coach | Athlete profile |
| admin | qa-admin@dcvault.test | Base, Admin (isAdmin) | Athlete profile. Use it for staff flows (`manage_classes`, `manage_credits`, `manage_attendance`): coaches do not get `manage_classes` |
| noprofile | qa-noprofile@dcvault.test | Base | No profile (onboarding paths) |

Re-running the seed resets the user, password, roles, and profile. It does **not** touch purchases,
credits, reservations, classes, or training groups. Set those up per task with the existing scripts
in `dcvault/server/db/` (`registerAthlete.js <userId> [quarter]`, `seedClassPackages.js`,
`seedTrainingGroups.js`), or the app's own admin screens (that's also worth recording). Write every
setup step into the report so the user can reproduce it.

Needing an account the table lacks (for example, a parent with two athletes)? Add it to
`QA_ACCOUNTS` in `dcvault/server/lib/qaAccounts.js`, update its tests, and re-seed. Do not create
ad-hoc users by hand.

## 3. Create the run folder

```bash
RUN=$($SKILL/scripts/new-run.sh <short-feature-slug>)   # qa-evidence/<date>-<slug>/ with REPORT.md
```

All evidence goes in `$RUN`. Name files `<surface>-<NN>-<what>.png|mp4|webm` in step order, e.g.
`ios-03-reserve-confirm-dark.png`.

## 4. Drive it and collect evidence

Evidence rules. These are the point of the skill:

- **One recording per flow**, started before the first action and stopped after the final state has
  been visible for ~2 seconds. A flow is one account doing one task end to end.
- **A screenshot at every checkpoint** in the plan: the starting state, each state that proves an
  expected result, and every error. Do not take screenshots only at the end.
- **Look at every screenshot** (Read the PNG) before you mark its step PASS. Describe what is
  actually on screen in the report's *Actual* column, not what you expected to see.
- Keep failures. A failed step's screenshot is the most useful evidence there is. Do not retake
  it until it looks fine.
- Capture server-side proof when the UI can't show it (for example, a row in the DB, or a line in
  `qa-evidence/.stack/backend.log`). Save it as `<surface>-<NN>-<what>.txt` and link it.

### iOS (Claude Desktop simulator panel)

```bash
$SKILL/scripts/ios.sh info                         # booted device, dev build installed?
$SKILL/scripts/ios.sh open                         # dev build → local Metro
$SKILL/scripts/ios.sh record-start $RUN/ios-01-athlete-reserves.mp4
#   ... tap/type/scroll in the simulator panel; at each checkpoint:
$SKILL/scripts/ios.sh shot $RUN/ios-02-class-list.png
$SKILL/scripts/ios.sh record-stop                  # the .mp4 is only valid after this
$SKILL/scripts/ios.sh appearance dark              # then re-shoot changed screens; set back to light after
```

- The dev build is `com.dcvault.dcvault`. If it's missing, build it with `npx expo run:ios` from
  `polevaultapp/DCVault` (Node 24). This takes several minutes. Tell the user before starting.
- Switching accounts: log out in the app (settings), then log in as the next QA account. The app
  keeps its session across launches. It may open already signed in as someone else. Always check who
  is signed in before the first step.
- Metro reloads on file changes. If a change doesn't show up, reload from the dev menu, or
  `ios.sh open` again.

### Android (computer use on the Emulator window)

```bash
$SKILL/scripts/android.sh boot --cold     # default AVD Pixel_10_Pro; a cold boot can take several minutes
$SKILL/scripts/android.sh open            # adb reverse 8080/8081 + launch dev build
$SKILL/scripts/android.sh record-start $RUN/android-01-....mp4   # 3-minute cap: one flow per recording
$SKILL/scripts/android.sh shot $RUN/android-02-....png
$SKILL/scripts/android.sh record-stop
```

- The dev build is **not** installed on the emulator yet (as of 2026-12-16). Build it with
  `npx expo run:android` from `polevaultapp/DCVault` (Node 24). It's a long Gradle build on this
  Intel Mac, so ask the user before starting.
- The Pixel_10_Pro saved snapshot is broken (`error while loading state … goldfish_pipe`), and a
  normal boot then stays `offline`. Use `android.sh boot --cold`. A cold boot takes a few minutes.
- `android.sh quit` stops the emulator when you're done.
- Recordings are 720 px wide, because the emulator's encoder rejects the full 1280×2856 resolution.

### Website (Playwright)

Write a flow script in `$RUN/flows/<name>.mjs` (it's kept with the evidence so the user can re-run
it) and run it with Node 24 from `$SKILL/web`:

```js
// Write the absolute path: the value of $SKILL + '/web/session.mjs'.
import { startSession } from '<$SKILL>/web/session.mjs';
const RUN = process.argv[2];
const s = await startSession({ evidenceDir: RUN, name: 'admin-adds-package' }); // video: web-admin-adds-package.webm
try {
  await s.login('admin');                    // QA key or { email, password }
  await s.shot('account');                   // web-admin-adds-package-01-account.png
  await s.page.getByRole('button', { name: 'Admin Panel' }).click();
  // ... assert with s.page (expect-style checks: throw if the state is wrong)
  await s.shot('package-added');
} finally {
  await s.end();                             // saves the video, prints console errors
}
```

```bash
cd $SKILL/web && nvm use && node $RUN/flows/admin-adds-package.mjs $RUN
```

- Make the script fail loudly (throw) when an expected element or text is missing. A screenshot of
  the wrong page is not a pass.
- `HEADED=1` shows the browser. Prefer headless. The video is recorded either way.
- Copy browser console errors that `end()` prints into the report. Known noise: two 403s and an
  `unload` permissions-policy warning on the account page.
- `.webm` plays in Chrome, not QuickTime. Say so in the report.
- `node $SKILL/web/smoke.mjs $RUN [account]` checks the setup works (login → account page).

## 5. Write the report

Fill in `$RUN/REPORT.md` (template headings are fixed):

- **Verdict** first: PASS / FAIL / PARTIAL, and what was not covered.
- Every step in the plan gets a row with Expected, Actual (what the evidence shows), PASS/FAIL, and
  a relative link to its evidence file.
- **Issues found**: bugs and visual problems (dark mode, clipped text, misaligned spacing, wrong
  colors, loading states that never end), even ones outside the change. Each issue gets its step
  number and evidence.
- **Not checked**: anything in scope that was skipped (for example, Android without computer use).

Then tell the user, briefly: the verdict, the run folder path (absolute), the 2–3 files to look at
first (usually the recordings), and any issues. Do not paste the whole report into chat.

## 6. Clean up

- `$SKILL/scripts/stack.sh stop` stops only what `stack.sh start` launched. Ask first if the user
  might keep using it. Leave a stack you reused alone.
- Stop any recording still running (`record-stop`).
- Set the simulator/emulator appearance back to light if you changed it.
- Leave QA accounts and the data you created in place, unless the user asks. They're local and
  reproducible, and the report says what was created.
- Do not commit `qa-evidence/`. It is outside both repos.

## Troubleshooting

- **Backend won't start:** `qa-evidence/.stack/backend.log`. Check MySQL (`brew services list`) and
  `nvm use` (Node 16).
- **App shows a network error:** backend down, or on Android `adb reverse` was lost after an
  emulator restart. Re-run `android.sh open`.
- **Seed says a role is missing:** start the backend once (it seeds roles and permissions), then
  re-seed.
- **Website login times out:** the login markup may have changed. Update the selectors in
  `web/session.mjs` (`#login-email`, `#login-password`, the submit button).
