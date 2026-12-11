# Pravix tests

One suite for every app, tagged by app and topic. On GitHub, this folder is `_ci/`; Pages doesn't serve it, because Pages leaves out folders that start with `_`.

## Running
```
python3 tests/run.py SITE                        # everything, in Chromium
python3 tests/run.py SITE --app treatment        # one app
python3 tests/run.py SITE --topic motion         # one topic, across apps
python3 tests/run.py SITE --app treatment --topic typography
python3 tests/run.py SITE --id n230,t259         # named sections
python3 tests/run.py SITE --engine webkit        # the sections written for both engines, in WebKit (Safari's engine)
python3 tests/run.py SITE --list                 # what there is, with its tags
```
- `SITE` is a folder with the website in it: a checkout of the repository, or a build.
- Screenshots go to `--shots`.
- A section that fails is run once more on its own. If it passes then, it's reported as **flaky** (a warning), not as a failure.

**Apps:** anesia, treatment, flow, or, sgvp, kura, checkin, directory, scheduling, forms, grid, yakuri, topbar, command.

**Topics:** layout, typography, motion, color, accessibility, dark-mode, icons, materials, branding, menus, toolbars, sheets-alerts, search, drag-drop, writing, charts, sharing, feedback, notifications, data-entry, calendar, drugs, offline, sign-in, printing, behaviour.

## Layout
| Path | What it is |
| --- | --- |
| `core.py` | Shared setup: the local web server, the fake in-memory Firebase, the synthetic training patients, the pinned clock (Fri Oct 23 2026, 11 AM Los Angeles), `ok()`, `new_page()`, `@section`. |
| `helpers.py` | Page openers that several sections share: `flow_page`, `p222`, `ts230`, `ts232`, `ts245`, and the seeds they use. |
| `tsh.py` | The Treatment harness behind the per-build checks: `ts()` opens a sheet in any size, look and section. |
| `sections/<app>.py` | The tests, one module per app; `suite_wide.py` checks every app at once. |
| `sections/treatment_tNNN.py` | A build's own checks. They run in Chromium and WebKit. |
| `sections/local_*.py` | Build machine only (see below). |
| `fixtures/` | The fake Firebase, seeds, probes, and the stand-in drug library. |
| `fonts/` | Maps the Apple system font names to Inter, so text measures the same everywhere. |
| `timings.json` | How long each section takes. Shards are balanced with it. |
| `seal_csp.py` | Seals Flow's page: writes its content policy with a hash for every inline script (n380) and the `?v=` of Flow's files (n383, n384). See below. |

## Adding a build's checks
Add a section to the app's module, or a new `sections/<app>_tNNN.py`:
```python
@section(id='t260', title='n260 · what the build changes', apps=['treatment'], topics=['layout'], engines=('chromium', 'webkit'))
async def s_t260(br):
    ctx, pg, errs = await ts230(view='sheet')
    ok('the thing it fixes, and what it was before', await pg.evaluate("…"), "details shown when it fails")
```
- Every section gets the browser and starts from nothing. Anything it leaves open is closed after it.
- Wait for the condition you're testing with `until(pg, js)`, not a fixed time: GitHub's machines run at a different speed from the build machine.

## After changing Flow (n380, n383–n389)
**Where Flow is.** `index.html` has the markup, three small styles that paint before anything loads, and about twenty small scripts that run before the app. The page loads five files from `assets/flow/`:

| File | What it is | Edit it? |
| --- | --- | --- |
| `app.css` | The styles that sat in `<head>`: the base sheet and the blocks after it, each under a heading with the id it had. | yes, here |
| `layers.css` | The styles that sat in `<body>` (`pvx-n144-css` … ). Linked in `<body>`, so it comes after the styles the shared assets add to `<head>`. | yes, here |
| `app.js` | Flow's main script. | **no: built** |
| `layers.js` | The blocks that follow it, in the order they run. | **no: built** |
| `layers2.js` | The blocks that run after the Yakuri library: n254 on. | **no: built** |

**The three script files are built from pieces (n389).** The code is in `_source/flow/`, one small file per piece, named `feature.piece.js`:

- `drawer.fill-drawer.js`, `care-team.care-team.js`, `add-patient.breeds.js` … are pieces of the main script;
- `disposition.endings.js`, `flags.patient-flags.js`, `hig.n370-sheets-and-windows.js` … are blocks (`hig.` is a pass over the whole app for one Human Interface Guidelines page);
- `order.json` lists the pieces of each built file **in the order they run**;
- `INDEX.md` (written by the build) lists every piece by feature, and every function that has layers with the pieces that add them. Start there.

To change Flow's code: edit the piece. To add a block: add `feature.name.js` to `_source/flow/` and one line at the end of `layers2.js` in `order.json` (`{"file": "feature.name.js", "title": "pvx-n400-js"}`); the build gives it its heading and its own `try{ … }catch`, so write the block's code only. Then run the seal, which builds first.

- **Never edit `assets/flow/app.js`, `layers.js` or `layers2.js`.** Each carries the SHA-256 of its body; the seal refuses a built file that was changed by hand and says so. `flow_t389` fails on it too.
- **Don't move a piece in `order.json`** unless the order is the change: a layer added later is outermost, a listener added later runs later.
- A new style block goes at the end of `layers.css` under a heading like the others. Later wins, as it did in the page.
- An address in a style is written from the site's root (`url("/assets/img/…")`).
- `_source/` is not served by the site (GitHub Pages skips folders that start with `_`, as it does `_ci/`).

**After any change, run the seal:**
```
python3 _ci/seal_csp.py .            # after a change to a piece in _source/flow/, to an inline script in index.html, or to a style file in assets/flow/
python3 _ci/seal_csp.py . --check    # says whether the page is sealed
```
- **The policy (n380).** Flow's `index.html` carries a content security policy that lists every inline script by its SHA-256. An inline script that isn't in the list doesn't run. `flow_t380` fails first if the seal was missed, and names this tool.
- **The `?v=` (n383, n384).** The page asks for each of the five files as `file?v=<the start of its SHA-256>`, in its tag and in its preload. The seal writes those, so a changed file is a new address. `flow_t383` and `flow_t384` fail if one is stale.
- **The build (n389).** The seal first runs `_ci/build_flow.py`: it joins the pieces into the three script files and rewrites `INDEX.md`. `python3 _ci/build_flow.py . --check` alone says whether the built files are what the pieces give.
- Markup needs no seal.

**Three things a block no longer does for itself (n385, n386, n387).** They are declared in `core.helpers.js`, `core.watch.js` and `core.steps.js`, the first pieces of `app.js`.

| Instead of | A block writes | Why |
| --- | --- | --- |
| its own `esc`, `typing`, `pad`, `byId` … (or the old `bcEsc`, `ctEsc`, `rdEsc`, which still work) | `pvxEsc(text)`, `pvxEscQ(text)`, `pvxTyping()`, `pvxPad2(n)`, `pvxPatientById(id)` and the other helpers in the n385 section | One copy of each. A helper goes in that section only if it uses nothing but page-wide names. |
| `new MutationObserver(fn).observe(document.body, options)` | `pvxWatch(fn, options, document.body)` (or `document.documentElement`) | One observer per target for every block. Each caller still gets only the records its options ask for, in the order the callers registered. A watcher on one element keeps its own observer. |
| `var old=fillDrawer; fillDrawer=function(p){ var r=old.apply(this,arguments); …; return r; }` | `pvxAfter('fillDrawer', function(p){ … }, 'n400')` | The function stays one function with a list of layers. `pvxBefore` runs before it; `pvxWrap(name, function(inner){ return function(p){ … }; }, who)` is for a layer that decides whether the function runs or changes what goes in or comes out. |

- The order of layers is the order the blocks run: the last one added is outermost. `pvxSteps.of('fillDrawer')` lists them in the console, and the same list is written above the function in its piece (`INDEX.md` says which piece). `flow_t387` fails if the two differ, so **after adding a layer, add it to that comment**.
- The function's own code is `NAME$base`. A function nobody has added to yet has no `NAME$base`; the three calls then wrap it the old way, so they work for any page-wide function.
- Never put a function in place of one of these by assignment (`fillDrawer=function…`): the layers added after it would run inside it, in the wrong order.
- An inline `on…=` handler can't be sealed and won't run: add a listener in a script instead.
- Only Flow's page has the policy. Rounds, Treatment and the other apps are unchanged.
- **A check that reads Flow's source** uses `core.flow_code()`: the page and its five files as one text. `core.flow_style('pvx-n184-css')` gives one style block by the id it had.

## After changing the Command Center (cc1)
**Where it is.** `/command/` is the owner's page: `index.html` (markup only: its content policy allows no inline script), `boot.js`, `app.css`, `settings.js` (the list of settings it can change) and `app.js`. The settings reader every staff page loads is `assets/pvx-config.js`; `assets/pvx-appearance.js` loads it, as it loads the account card and the reviewer guard.

```
python3 _ci/stamp_command.py .            # after a change to any of those files: writes their ?v=
python3 _ci/stamp_command.py . --check    # says whether every ?v= is current
python3 _ci/run.py . --app command        # its checks (cc1, cc1-reader, cc2, cc2-drag, cc2-apply, cc3, cc3-scope), Chromium; add --engine webkit
```
- **The `?v=`.** Each file's address carries the start of its SHA-256, in `command/index.html` and, for the reader, in `assets/pvx-appearance.js`. `cc1` fails first if a stamp was missed, and names this tool.
- **Waiting in a check.** The page's policy has no `'unsafe-eval'`, which Playwright's `wait_for_function` (and so `until`) needs to poll inside the page. On this page use the `wait(pg, js)` in `sections/command_cc1.py`, which asks from outside.
- **A new setting** is one entry in `command/settings.js`, plus `pvxConfig.get('its.id', builtInValue)` where an app uses it. The built-in value is the fallback, so a setting nobody has published changes nothing.
- **The rules** for `pvx_config/{hospital}` (live settings, change log, draft) are checked in the emulator: `security/command-center.test.cjs`, in the same run as the other rule tests. Publishing them is the manual "Publish Firestore rules" action, as for every rules change; until then the page says "The Command Center can't save yet" and staff pages keep their built-in values.

## After changing the hospital, top bar or announcement settings (cc2)
**What cc2 added.** In `/command/`, Settings has the hospital (short name, full name, address, a logo for dark bars and one for light bars), the top bar (app order and More menu) and the announcement. `assets/pvx-apply.js` puts them on a page; `assets/pvx-appearance.js` loads it right after the reader.

| File | What it is |
| --- | --- |
| `command/settings.js` | The list of settings. A setting's `type` picks its editor: `text`, `image`, `navbar`, `banner`. |
| `assets/pvx-config.js` | The reader. cc2: the public copy (below), `pvxConfig.list(id, fallback)`, `pvxConfig.asset(value)`. |
| `assets/pvx-apply.js` | Logo, name and footer; asks the top bar to lay out again; the announcement strip. Touches nothing while nothing is published. |
| the top bar code | 29 copies (22 SGVP pages, Scheduling ×2, OR, Anesia, Directory, Rounds, Ultrasound, Yakuri's shell, Treatment's `src/layers.js`, Flow's `_source/flow/shell.top-bar.js`). Each reads `nav.bar.order` and `nav.bar.more` with its own lists as the fallback. They must stay identical. |

- **Who can read a setting is its first word.** `hospital.…` and `nav.…` are also copied to `pvx_public/{hospital}`, which needs no sign-in (sign-in screens, client check-in, the tracker, the form-verification page and Yakuri read it). Everything else is staff only. The rules refuse any other group in the public copy, and `cc2` fails if `settings.js`, `app.js` and `firestore.rules` stop agreeing. **Never put anything a stranger may not see under `hospital.` or `nav.`**
- **A logo** is redrawn in the Command Center as a PNG (trimmed, at most 232 px tall), staged as `{data, w, h}` and published as `{asset, w, h}`: the picture goes once to `pvx_public/{hospital}/assets/{sha256 of its base64}`. The rules check that name.
- **The top bar list is reordered by dragging a row's handle** (`drag()` in `navRow`, `command/app.js`) or with Move up / Move down. The handle is hidden from the keyboard and screen readers, which use the buttons. While a row is held the page isn't redrawn (`hold` in `paint`), so a change that arrives waits until the row is let go. `cc2-drag` checks it with the mouse and with a finger's pointer events (`FINGER`; Playwright's own touch can only tap).
- **After changing a top bar copy:** Treatment needs `python3 treatment/src/build.py` (terser 5.51 gives the committed file exactly), Flow needs the seal, and `rounds/app.js`, `ultrasound/app.js` and `yakuri/pvx-shell.js` are named with a `?v=` in their pages.
- **The `?v=`.** `python3 _ci/stamp_command.py .` also stamps `assets/pvx-apply.js`, and the seven pages that name the reader and the applier themselves because they don't load `pvx-appearance.js`: `checkin/index.html`, `flow-client-checkin.html`, `track.html`, `v/index.html` and Yakuri's three pages.
- **In a check, the database's address is stood in for.** The stand-in Firebase has no project, so a page asks nothing unless the check gives it one: `APP2`, `mock()` and `publish_to()` in `sections/command_cc2.py` answer the public copy (`:batchGet`), a logo, the live settings and the draft.
- **A section that uses another section's helpers** imports the module by its bare name (`from command_cc1 import …`), as the runner does. `from sections.command_cc1 import …` loads it a second time and every check in it runs twice.

```
python3 _ci/run.py . --id cc2-drag                # the top bar list: dragging a row by its handle
python3 _ci/run.py . --id cc2,cc2-apply           # the editors and one publish; the settings on Flow, Yakuri, check-in, the tracker, the verify page
```


## After changing people and roles (cc3)
**What cc3 added.** In `/command/`, **People** (who is who, role, suspend and reactivate, an end time, a password reset email, a record for a sign-in that has none) and **Roles** (what each role can open). On staff pages, `assets/pvx-scope.js` makes a person's record plain on screen.

| Where | What it holds |
| --- | --- |
| `staff_members/{uid}` | A person's record. cc3: `until` (an end time; after it the record opens nothing), `access: {care, admit, program}` (present only once roles are on), and `log_id`, `changed_at`, `changed_by_uid` on a record the owner has changed. |
| `pvx_people/{hospital}/who/{uid}` | Who an account is: `uid, email, name, seen_at`. A staff record holds no name, so each person's own browser writes theirs once a day (`pvx-scope.js`, by REST). Only the owner reads them. |
| `pvx_people/{hospital}/log/{auto id}` | One entry per change to a record, in the same write as the change. Never changed or deleted. |
| `access.roles` (a setting) | The matrix. It has no row in Settings (`hidden`); the Roles tab publishes it and then writes each person's three answers onto their record. |

- **The rules read the record, not the matrix.** `careStaff()`, `programStaff()` and `mayAdmit()` in `firestore.rules` look at the signed-in person's own `access`. A record without it opens everything it did before cc3, so nothing changes for anyone until the owner turns roles on. The matrix is only where the owner's answers are kept and published.
- **Which collections are "patient care" and which are "the program"** is decided in `firestore.rules` (search for `careStaff()` and `programStaff()`). The clinical apps share `visits` and `sheets`, so they open or close together. A new clinical collection takes `careStaff()`, not `staff()`. `assets/pvx-scope.js` has the matching lists of pages and top-bar links (`onCare`, `onProgram`, `CARE_NAV`, `PROGRAM_NAV`): keep the two in step.
- **A change to a person is two documents in one write** (the record names its log entry, the entry names its record; the rules refuse either alone). The rules may read only so many documents per write: eight people fit (`security/people-roles.test.cjs` checks the page's exact write), so `savePeople` in `command/app.js` goes eight at a time, and one at a time if the database refuses a larger write.
- **Who may admit.** With roles off it is still the Directory's list (`assets/pvx-admit.js`). With roles on, `pvx-scope.js` wraps each app's `pvxCanAdmit` / `tsCanAdmit` so the record's `access.admit` decides, and the rules refuse a visit becoming `Admitted` from a record that says no.
- **What the free plan can't do:** create a sign-in, delete an account, or sign someone out everywhere. Those need a server. A sign-in is still created in the Firebase console; the People tab then takes its User UID. Suspending and an end time work now, because the rules stop answering the record.
- **"See Pravix as a role"** (`?pvx-as=technician`) changes the owner's screen only, for that tab; the database still answers the owner. It is ignored for anyone whose own record isn't the owner's.
- **The attribute `data-pvx-closed` is taken** (the apps mark their own closed panels with it). `pvx-scope.js` marks a removed link with `data-pvx-noaccess`.
- **The `?v=`.** `python3 _ci/stamp_command.py .` also stamps `assets/pvx-scope.js` in `assets/pvx-appearance.js` and `yakuri/pvx-guard-n243.js`, then the guard in Yakuri's three pages. `/assets/pvx-admit.js` is named in `command/index.html` without a `?v=`, because it is rebuilt with the Directory.
- **In a check.** `sections/command_cc3.py` has the people (`PEOPLE`), a stand-in for the Directory's list (`DIRECTORY`), a database that counts each write's documents and can refuse one (`SETUP`), and `staff(br, user, path, world(record))`, which opens a staff page as someone whose own record is `record`.

```
python3 _ci/run.py . --id cc3,cc3-scope             # People and Roles in the Command Center; a record's answers on Flow, the Directory and the program
```

## After changing Insights (cc4)
**What cc4 added.** In `/command/`, **Insights**: the owner's figures for a period (this month, last month, 7, 30 or 90 days). It only reads, and no rule changed for it: the owner's account may already read every record below.

| Figure | Where it comes from |
| --- | --- |
| Pets through the door, how they arrived, exam wait, doctors | `visits` (Flow): `arrival_time`, `arrival_type`, `status`, `timeline`, `exam_wait_min`, the care team's primary clinician (else `doctor_id`) |
| Total cases | The arrivals, plus every other patient on a treatment sheet during the period (`sheets`: `admitted_at`, `closed_at`, `visit_id`) |
| Charges | `sheets/{id}.charge_check`, which Treatment Sheets saves when a sheet closes: `total` (its lines priced by their codes), `entered`, `open`, `waived`; `level_lowered_amt`. Open sheets have none yet |
| Relief doctors | `dsched_pub/{yyyy-mm}.shifts` (the published month) priced with `dsched_private/{year}.finance`, with the schedule's own arithmetic |
| OR | `sheets/{id}.surgery` on a day of the period, cancelled ones apart (a surgery is on a sheet that was open on its day, so the sheets already read hold them all) |
| Technicians | Marks with `status: 'completed'` in `sheets/{id}/days/{yyyymmdd}` (by `uid`, else initials), and technicians on a visit's care team |

- **The look** (Dec 8, from a reference Daniel sent): one thing leads in each place. Charges is the one filled tile (the opposite surface, `--inv`: paper on navy, navy on grey); the day chart is quiet but for the busiest day, lit with its count above it; the first row of a ranked list is the full colour. "When they arrive" is a square for each hour of each weekday, an average for one such day (a phone turns it: weekdays across, hours down). No text sits on a `color-mix` colour, because the contrast scan can't read one.
- **Export CSV** saves the period's figures and lists as a file. No patient is in it, and a name that starts like a formula is kept as text.
- `command/insights-core.js` is the arithmetic (records in, figures out); `command/insights.js` reads and draws. `command/app.js` shows any section registered in `window.ccViews` under its tab and hands it its tools.
- Visits are asked for with `tenant_id ==` and `last_at >=`, the index Flow's own list wants (`visits: tenant_id ↑, last_at ↑`). Without it the page reads the whole list once, as Flow does, and shows the address that creates the index.
- A period is read once and kept until "Count again" or sign-out. The page says how many records it read; on the free plan the hospital shares 50,000 reads a day, and 90 days is the costly one.
- The relief arithmetic is a copy of Scheduling's (`rateFor`, `bonusFor`, `shiftCost` in `scheduling/doctors/index.html`). `cc4-relief` runs both on the schedule's 2026 year and fails if they differ: change one, change the other.

```
python3 _ci/stamp_command.py .                    # after a change to command/insights*.js
python3 _ci/run.py . --id cc4,cc4-relief          # every figure against seeded records; relief against the schedule's own totals
```


## After changing Pulse (cc5)
**What cc5 added.** In `/command/`, **Pulse**: anesthesia, live. Every record in Anesia that is planned, under anesthesia or just ended, as Anesia saves it (Anesia saves each entry at once, so a reading is here within a second or two). It only reads, and no rule changed.

- One listener on `anesia_records` (`tenant_id ==`, `status in planned / active / ended`) from sign-in to sign-out, so the tab can count who is under anesthesia from any section. Signed records aren't read. Another section isn't redrawn when a reading arrives.
- `command/pulse.js` draws; every figure is worked out by **Anesia's own engine** (`/anesia/engine.js`, now also named by `command/index.html`): the weight in force, the gas setting, who is on the case, what is running, antibiotic redose. Change the engine and `stamp_command.py` must be run, or `cc1` fails.
- A card: the patient, procedure, how long, the latest HR, RR, SpO₂, EtCO₂, MAP (systolic if there is no mean) and temperature, each over its own trace; what is running; the last event; who is on it; a way into Anesia (`/anesia/#r=<id>`). Recovery cards show milestones and the last check. Training records are marked.
- Nothing judges a reading. The only cue: vitals not written down for 10 minutes (`LATE` in `pulse.js`).
- A start and an end are announced with a toast. The minutes move on a one-second clock that edits text, not by redrawing.
- A section can now have `open(tools)`, called at sign-in, beside `view` and `reset`.

```
python3 _ci/stamp_command.py .          # after a change to command/pulse.js or anesia/engine.js
python3 _ci/run.py . --id cc5           # records on a fixed day, then a reading, a start and an end arriving
```

**Pulse, four fixes (Dec 9).** Daniel: "Do the first four fixes." The lead tile is navy (not the inverse paper of Insights), takes the whole row, and draws today's cases on one clock (`#ccPulseToday`: anesthesia, recovery, finished, now; the clock moves now and the live bars each second). Each vital shows which way it moved against the last reading at least 15 minutes older (`.cc-trend`, no arrow for a younger case; never a judgement). The two checks before incision (patient confirmed, time-out) are on each case card (`.cc-checks`, from `Anesia.isConfirmed` and `Anesia.timeoutStatus`). Who is on the case has its own row in the footer. cc5 has 6 checks for them.

## After changing the Today board or the alerts (cc5, cc7)
**Today board (Dec 9).** Daniel: "One shared clock across the top, and every case as a bar: planned, anesthesia, surgery, recovery, done." `#ccPulseToday` in `command/pulse.js` (`board`, `phases`, `stateOf`, `dayCases`). Surgery is incision to procedure end (else closure). A record that leaves Pulse's listener (signed) stays on the board from memory; one signed earlier today is asked for once at sign-in with `tenant_id ==, end >=`, which needs the index `anesia_records: tenant_id ↑, end ↑` (without it the board says so). Phase colours were checked with the dataviz validator on both card surfaces. The lead tile no longer carries a timeline. cc5 checks the rows, the clock, the spoken rows, a name taking you to its case, and a case signed while open.

**Your alerts (Dec 9).** Daniel: "You set the rules [...] Pulse stays quiet until one of your rules is met, then it surfaces at the top." Six kinds (a vital past a number for N min, no vitals for N min, redose overdue by N min, anesthesia over N min, recovery over N min, incision before the checks), judged in the page every 5 s against the records. Saved to `pvx_config/{hospital}/owner/alerts` (`{rules ≤ 20, training, updated_at, updated_by_uid}`); **a new rules block** lets only the owner read and write it, any sign-in age, never delete (`security/command-center.test.cjs`, 3 new tests). Until the rules are published the window says Pravix refused, and the rules still work on that screen. cc7 checks them.

```
python3 _ci/run.py . --id cc5,cc7     # the board; the alerts
```

## After changing the live mirror (cc6)
**What cc6 added.** Daniel (Dec 9): "Remember this is to display on my command center. It's view only. Imagine I can see what the techs see in real time." On each Pulse card under way or in recovery, **Watch live** opens Anesia's own screen for that case in a window, with the Command Center blurred and out of reach behind it (on a phone, a sheet from the top edge), in a frame: `/anesia/?embed=1&watch=1&theme=<dark|light>#r=<id>`. No rule changed.

- **Watch mode lives in Anesia** (`anesia/app.js`, its first block, and `var WATCH` in the main one). `?watch=1` turns it on for any page load; it makes the page view-only, it never grants anything.
  - **Nothing is written anywhere:** `change`, `createRecord`, `flush`, `syncSheet` stop; no presence document is written or deleted (the watcher still reads who else has it open); no `localStorage` or `sessionStorage` (drafts, the last record, zoom, tips, the glass guard); the theme script takes `&theme=` and saves nothing; `assets/pvx-scope.js` skips its once-a-day name write.
  - **Nothing can be pressed, typed or dragged:** a capture listener registered before any other in the file stops clicks, keys, input and drags; controls take no pointer (CSS `html.an-watch`). Arrows and page keys still scroll; **minutes per column** (`[data-zoom]`) still works. Tab and Escape are sent to the Command Center (`postMessage`: `watch-tab`, `watch-close`), and so is use (`watch-awake`, at most every 2 s) for the idle lock.
  - **One record:** a watcher listens to `anesia_records/<id>` only, not the whole list, and stops when the frame goes away.
  - The save chip says **View only**; the team chip lists the team instead of "You're not on it".
- **In the Command Center** (`command/pulse.js`): a dialog window (`#ccMirrorWin` in `#ccMirror`, which blurs the page and closes on a press beside the window; the page behind is `inert`), focus on Close, Tab kept inside (Open in Anesia, Close, the record), Escape from either side, focus back to Watch live. The appearance switch reaches the frame's `body.dark` without saving. Sign-out and the idle lock close it (a section may now have `lock()`); use inside the frame counts against the lock through `KIT.awake()`. The content policy now has `frame-src 'self'`.
- **Tests:** the frame needs the page's stand-in database. `FRAME` in `command_cc6.py` hands the frame the top page's `firebase` and clock, as the real frame shares the signed-in account.
- `stamp_command.py` now also stamps Anesia's own page (`app.css`, `app.js`, `engine.js` by relative address).

```
python3 _ci/stamp_command.py .               # after a change to anesia/app.js, app.css, engine.js or command/pulse.js
python3 _ci/run.py . --id cc6,cc6-lock       # the mirror, nothing written or pressable, a reading arriving; the idle lock
```

## After changing Rewind or Wall mode (cc8)
**Rewind (Dec 9).** Daniel: "Every Anesia entry has a time, so you could scrub back through any case and watch it unfold, like a flight recorder." A **Rewind** button on each case card, recovery card and finished row of the Today board opens the mirror with a bar under the record: Live (Final for a finished case) or Rewind, play and pause, a scrubber from when the case was set up to now (or to its signature, or the end of recovery), and a speed (1, 5 or 15 minutes a second). The Command Center posts `{anesia:'rewind', at}` to the watch frame (`at: null` is live); Anesia's watch mode keeps `REWIND`, and `recOf()` passes each record through `rewindCut(r, T)` while `now()` returns `T`.
- **As it stood on the screen:** an entry appears at the time it was charted (`ca`, else `at`, `from`, `start`); a strike at `void.at`; a stop, a hand-over, an end, recovery marks, checks and the signature when they happened; the status follows (planned, active, ended, signed). A reading written down late appears late. Nothing is written; only the watch frame listens for the message, and only from its parent.
- Arrow keys move a minute, Page Up and Down ten, Home and End the ends; the slider says the moment in words.

**Wall mode (Dec 9).** Daniel: "A full-screen TV view for your office. It rotates through Pulse, the Today board and Insights in big type. A privacy switch shows initials instead of patient names." The **Wall** button in the top bar (`#ccWallBtn`) asks for full screen and a screen wake lock, hides the bar, tabs and footer, and turns every 20 s (`window.CC_WALL_SEC` in a test): Pulse (alerts, the four tiles, cases under way), the Today board, Insights (tiles and the first row). Its own strip shows the hospital, the three turns, the privacy state and the time; the controls (the turns, Pause, Patient names, Exit) come up when the mouse moves and fade after 4 s. Arrows, Space and Escape work. `KIT.wall()` gives a section `{part, initials}`; Pulse's `name()` gives initials then (Biscuit → B.), toasts included. Nothing inside the pages can be pressed, and the mirror won't open. The page zooms to fill a TV (`--wz` and `#ccView` zoom), never below its own size.
- **Initials by default.** Names come back with the switch, remembered in this browser (`pvx_cc_wall_names`).
- **The idle lock seals instead of blanking:** after 15 minutes untouched the TV keeps showing, and bringing names back or leaving asks for the password (`wall-names`, `wall-exit` in `askPassword`). Hiding names never asks.

```
python3 _ci/run.py . --id cc8,cc8-wall,cc8-seal     # rewind; the wall; the wall sealing itself
```

## After changing today's charges or tonight's forecast (cc9)
**Today so far (Dec 9).** Daniel: "Charges add up on open treatment sheets as the codes are entered: 'today so far', not only after a sheet closes." The pricing lives in Treatment Sheets, so Treatment Sheets now keeps each open sheet's figures in **`charge_live/{sheet}`** (`treatment/store.js`, `chLiveNow`): today's lines priced exactly as its Charges tab prices them (`chLines(today)` and `ccSums`), the part entered on the invoice, the number of lines and of unpriced lines. It writes when a figure changes, at most once a minute a sheet (`window.TS_LIVE_MS` in a test), after reading the code list and prices once per page; closing a sheet marks it closed. A sheet's figure moves only while it is open on some screen. **A new rules block:** care staff write it for a sheet that exists, with figures only, stamped with who and when; care staff (the owner among them) read; never deleted (`security/command-center.test.cjs`, 3 new tests). The Command Center listens to today's documents (`tenant_id ==, dk ==`) from the first look at Insights to sign-out.

**Tonight (Dec 9).** Daniel: "Compare that with tonight's schedule: 'Tonight usually runs 30% busier than staffed.'" 5 PM to 7 AM. Each hour's usual pets: the same hour on the same weekday over the last eight weeks (visits, by arrival time). Each hour's doctors: the published schedule (`dsched_pub`) at the middle of the hour; an open shift is no one. A usual night: the last 56 nights with a published schedule, pets over doctor-hours. The headline compares tonight's pets per doctor-hour with that. Hours where each doctor gets more than 1.25 times a usual night are amber and named. Doctors only: technicians aren't on a schedule in Pravix. Read once a day; nothing is written. The arithmetic is `command/now-core.js`, the reading and drawing `command/now.js`, at the top of Insights (and on the wall's Insights turn).

```
python3 _ci/stamp_command.py .                       # now stamps treatment/store.js too
python3 _ci/run.py . --id cc9,cc9-ts                 # the row in Insights; Treatment Sheets keeping the figures
```

## After changing the safety checks (cc10)
**Safety checks (Dec 9).** Daniel: "Compliance score. The share of cases with the patient confirmed, the time-out done, and the record signed on time, tracked over weeks." A card in Insights after the tiles (`ccNow.checks`, arithmetic `compliance` in `command/now-core.js`). A case: an anesthesia record, not training, whose anesthesia has ended, in the Monday-to-Sunday week it started; the last 12 weeks. **Patient confirmed:** before the incision (before the end of anesthesia when no incision was charted). **Time-out done:** the latest time-out by then has all of Anesia's eight items. **Signed on time:** within 24 hours of the end of recovery (of anesthesia without one); a record not yet signed within its 24 hours waits and isn't counted for that check. Headline: all three over the last 4 weeks against the 4 before. Three lines on one 0–100% axis in the Today board's validated colours, named in the legend and at their ends; a pointer shows a week; a table. Reads `anesia_records` (`tenant_id ==, start >=`, which needs the index `anesia_records: tenant_id ↑, start ↑`; without it every record is read once and the card says so), once a day. Nothing is written; no rule changed.

```
python3 _ci/run.py . --id cc10
```

## After changing Money (cc11)
**Money (Dec 9).** Daniel asked for three finance views from data Pravix already keeps: charges left off the invoice, discounts and waivers, and a month-end forecast. A tab of its own after Insights (`command/money.js`, arithmetic `command/money-core.js`). **Forecast:** this month's charges (closed sheets' charge checks, by the day each closed) carried to the last day at the pace of the month's full days, from the 4th on; against last month whole and by the same day, and the owner's monthly target (`pvx_config/{hospital}/owner/money`, `{targets: {'yyyy-mm': dollars}}`, carried forward until changed). Relief is the published schedule priced with Insights' arithmetic: worked through today and still scheduled, against the schedule's budget and last month. **Left off the invoice:** each charge check's open lines, Monday-to-Sunday weeks (4, 12 or 26), by service (Treatment Sheets' names), by doctor on the case (of their checked sheets), codes most often forgotten. **Discounts and waivers:** lines waived as "Doctor waived" and care levels billed lower are given away; the other three reasons are corrections and kept apart. Who pressed it is as the sheet recorded it (`charges_waived.{line}.by`; for a lower level, the names that set it). Each doctor's share of sheets beside the hospital's. One rule changed: the owner's money document (owner only, any sign-in age, its three fields, at most 36 months, never deleted; 3 emulator tests).

```
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc11,cc11-early,cc11-compare
```
**Compare months (Dec 9).** Daniel: "compare December '27 to December '26 and '25 […] it opens a calendar […] select three dates […] tell me what is losing money or what is making money […] 'Surgery −$3,500' compared to X date". A card under the forecast: one month to compare from (this month by default) and up to three to compare with (last month and the same month last year by default), each chosen in a calendar of a year's months. When one of them is this month, every month is cut to the same days. Each month's closed sheets (`closed_on`), published schedule and year's rates are read once. What moved against each month: each service's charges and three costs (relief, given away, left off the invoice), signed by what they did to the money, largest first, under $50 left out; a month with no closed sheets is named and not compared; relief is left out where a month's schedule wasn't published. `monthFigs` and `movers` in `command/money-core.js`.

## After changing how figures move (cc12)
**Figures (Dec 10).** Daniel: "Is there a way to make the numbers motion look more premium?", then "Across the command center". `command/numbers.js`, called by `app.js` after every drawing (`ccNum.scan`) and for the two tab badges (`ccNum.one`). A changed figure rolls only its changed characters, aligned from the right, up for a rise and down for a fall, the rightmost first; a large figure (`.cc-stat-value`, `.cc-now-big`, `.cc-mo-big`) counts up once a sign-in, when 60% of it is in view, and a section drawing itself again mid-count hands the count to its new figure. The element's text is always the final figure: the count (`data-num-show`) and the old characters (`data-o`) are drawn by the stylesheet, so checks read real values. Vitals never count. Off with Reduce motion, and in an automated browser unless `window.ccNumMotion = true` (cc12-num sets it); so no other section sees any motion.

```
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc12-num
```

## After changing Pulse's hospital view (cc13)
**The hospital now (Dec 10).** Daniel: "The rest of Pulse (the hospital live). Who's in the waiting room and for how long, time from arrival to a doctor, patients in hospital by ward, and the OR board." `command/floor-core.js` (the figures) and `command/floor.js` (listeners and drawing), called from `pulse.js`. Three listeners from sign-in, the same queries the apps use: Flow's open visits (`is_active == true`), Flow's visits since midnight (`last_at >=`, the index Flow already has; without it the time to a doctor counts only the patients still in the building and says so), and the open treatment sheets (`status == 'active'`), which carry Pravix OR's cases. The waiting room is in Flow's order (priority, then arrival), with Flow's 2-hour line; arrival to a doctor is Flow's own `exam_wait_min`; wards are the sheet's `patient.location` (ICU, Wards, Isolation always shown; no place is Treatment Area; outpatient sheets counted apart); the OR board is today's `surgery` by room, from its events. Anesthesia keeps its section under its own heading. On the wall, the four new tiles show with initials. No rule changed.

```
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc13,cc13-index
```

## After changing Pulse's attention list, hospital alerts, who's on or what is usual (cc14)
**Four more for Pulse (Dec 10).** Daniel: "Add the first four" of ten suggestions.
- **Attention list** (`attnList` in `command/pulse.js`, worked out in `judge` every 5 seconds and whenever the hospital changes): his met alerts first, then what the page already marks with no rule of his: a wait over Flow's 2 hours, an OR case past its booking, an open shift running now or no doctor on (`marked` in `floor-core.js`), and on an anesthesia case no vitals for 10 minutes or a redose due. An alert of his on the same thing stands in for the mark. Each says where it comes from, has Show or Go to case, and Seen until it clears; four shown, the rest behind Show more. Only his alerts turn the tab's badge amber or raise a toast.
- **Hospital alerts**: four more kinds in `KINDS` (`wait`, `room`, `orlate`, `docs`), judged by `ccFloor.hits` → `meets` in `floor-core.js`. Saved in the same owner document; no rule changed.
- **Who's on now** (`staffing` in `floor-core.js`): the months of yesterday, today and tomorrow of `dsched_pub`, each listened to from sign-in. Doctors only.
- **Now against usual** (`usual` in `floor-core.js`): the last eight weeks of visits, read once a day by `ccNow.history` in `command/now.js` and shared with Insights' Tonight; the first look at Pulse asks for it. In the building and waiting are the average at this time on the last eight of this weekday; the wait is the median of those seen by this time. Inpatients aren't compared.

```
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc7,cc13,cc14,cc14-layout
```

## After changing stays, staffing ahead, scorecards or notes on charts (cc15)
**Four more for Insights (Dec 10).** Daniel: "Length of stay and census", "Staffing ahead", "Doctor scorecards, turned on by you […] off by default", "Notes on charts". `command/more-core.js` (the figures) and `command/more.js` (his preferences, the cards, the notes window, the marks).
- **His preferences** are one more owner-only document, `pvx_config/{hospital}/owner/insights`: `notes` (≤ 200, `{id, date, text}`), `scorecards` (bool), `beds` (0 to 500, 0 = not set). Rules and 3 emulator tests added. Listened to from the first look at Insights or Money.
- **Stays and census** use the period's sheets Insights already read; inpatient = off the outpatient board. The usual stay is the 75th percentile of a service's stays (four or more), else the hospital's. No patient is named.
- **Staffing ahead** (`ahead`): the next 14 nights as Tonight works one out, from `ccNow.history` plus the published months and rates the 14 days touch, once a day.
- **Scorecards** (`scorecards`): by the doctor on the sheet; anesthesia records reach a doctor through `sheet_id`. Not built at all on the wall or in the CSV.
- **Notes** are marked by `ccMore.mark` / `marksFor` on the arrivals, census, safety-check, pace and weekly charts, each with a list in words (`legend`).

```
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc15,cc15-layout
cd security && npx --yes firebase-tools@13.29.1 emulators:exec --only firestore --project demo-pravix-security "node command-center.test.cjs"
```


## After changing Pulse's stages, load per doctor, today so far, code status or the day's rewind (cc16)
**Six more for Pulse (Dec 11).** Daniel, shown what else Pravix could put there: "Do 2 to 7". All in `command/floor-core.js` (figures) and `command/floor.js` (cards, the rewind bar). No rule changed.
- **Where patients are** (`stuck`): the stages past the waiting room; time in a stage is from Flow's own "<Stage> started" timeline line, else its last change. "Waiting on" is the flag staff set in Flow. Nothing says how long a stage should take.
- **Load per doctor** (`load`): open visits plus inpatient sheets, matched by last name with the doctors on now from the schedule.
- **Today so far** (`dayFlow`): arrived, admitted, went home since midnight, hour by hour, with today's charges from `ccNow.live` (the figure Insights shows).
- **Code status** (`codes`): Flow's `resus_pref` for the building, the sheet's `patient.code` for inpatients, and who has none.
- **Rewind the day** (`asOf`, `sheetsAsOf`): the last 24 hours from what Flow, Pravix OR and the schedule wrote down. Not rewound, and off the page while rewound: wards, code status, charges, load, anesthesia, what needs attention. Alerts are always judged live. An OR step set without a time shows as the step before it. Never on the wall; leaving Pulse ends it.

```
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc16,cc16-layout
```


## After changing Pulse's overdue treatments (cc17)
**Overdue treatments (Dec 11).** Daniel: "Add 1 - 3" of the same list; 2 and 3 were cc16, and he confirmed the first. `overdue` in `command/floor-core.js`, `dueCard` in `command/floor.js`. No rule changed, no new read.
- It is a port of the Treatment Sheets board's own count (`blocksFor`, `freqTimes`, `slotMin`, `sgWin` in `treatment/`): today's slots of each order on an active sheet, minus what the sheet's `digest.done` or `marks` say was charted; overdue 18 minutes past its time; over 120 minutes is "over 2 hours late". **If Treatment Sheets changes how it counts, change this with it.**
- Not counted: discontinued, continuous, draft, PRN and the like; slots before today's admission; slots held while the patient is in surgery. A slot inside a finished surgery is due when the patient left the room.
- Unlike the board (6 AM to 8 PM blocks), every hour of today counts. Not rewound, not on the wall, not an alert.

```
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc17,cc17-layout
```


## After changing Pulse's ultrasound queue, Rounds or client check-in (cc18)
**Three apps Pulse didn't read (Dec 11).** Daniel: "Do the first three" of ultrasound queue, Rounds, client check-in, Kura stock, interns. `ultrasound`, `rounds`, `roundsKey`, `checkins` in `command/floor-core.js`; `usCard`, `roundsCard`, `checkinCard` in `command/floor.js`. No rule changed; two more listeners.
- **Ultrasound queue**: Pravix Ultrasound's own fields on the visit (`visit.ultrasound`, `usToDb`), counted as `ultrasound/app.js` does (`usEff`, `usOpenCase`, `usQueue`, `US_WAIT_WARN` 45). Also a critical finding not yet marked seen (`critSeenAt`) in the last 24 h.
- **Rounds this shift**: `visit.rounds.review['<rounds day>:<shift>']` (`rdReviewKey`): the rounds day starts at 5 AM; morning 5–13, evening 13–21, overnight 21–5. Census = Admitted or Hospitalized, `rounds.outcome` null, `admitType` clinical (holds counted apart). Read with `visits where tenant_id ==, rounds.outcome == null`; if Firestore wants an index for it, the card says so.
- **Client check-in**: `client_intakes` for this hospital (Flow's own question), pending = status not completed or dismissed; flagged (`urgentReview.flagged`, `toxinWorkflow`) first. What the client wrote is never shown.
- A refused read shows on its own card, never in Pulse's banner. Not rewound, not on the wall, not in "what needs attention". **If Ultrasound or Rounds change how they count, change these with them.**

```
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc18,cc18-layout
```


## After changing Pulse's stock or interns, Kura's low-stock summary, or the program on the SGVP page (cc19)
**The last two Pulse ideas (Dec 11).** Daniel: "Do the last two" (stock running low from Kura, interns on today). `stock`, `interns`, `erShifts` in `command/floor-core.js`; `stockCard`, `internsCard` in `command/floor.js`. No rule changed.
- **Stock running low**: Kura works stock out with its own engine (Python, in Kura only), so **Kura now saves a summary**: `kura/src/web/pulse-summary.js` builds it from `lowStockList()` (`kura/src/app.js`), and `kura/src/web/kura-web.js` (`globalThis.kuraPulse`) writes it to `kura/{hospital}/meta/pulse` when it changed. Pulse reads that one document; it is only as fresh as the last time Kura was open, and the card says when. Kura's `?v=` was moved to `98fbb47ad8` for these files.
- **Interns on today**: `command/program.js` is the program's calendar copied from `sgvp/index.html` (`PVX_CURR`, `PVX_EXTRA`, `SERVICES`) by `_ci/program_from_sgvp.py`; **a change to the program on the SGVP page needs `python3 _ci/program_from_sgvp.py .`**, then `stamp_command.py`; cc19 fails until it is. Live: `curriculum/grid` (an admin's moves), `curriculum/timeoff` (approved only), `curriculum/holidays`, and today's ER shifts from `sched_months/{year}_{month from 0}`.
- Not rewound, not on the wall, not in "what needs attention". A refused read shows on its own card.

```
python3 _ci/program_from_sgvp.py .
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc19,cc19-layout
```


## After changing Money's "In the building now" (cc20)
**Three live money cards (Dec 11).** Daniel, shown ten ideas for the financials: "Add the first three". `inHouse` in `command/floor-core.js`; `nowCards` in `command/money.js`; `ccFloor.money` / `ccFloor.onMoney` in `command/floor.js`. No rule changed, nothing new read (the open sheets and the Rounds census Pulse already listens to).
- **Over the estimate**: `sheet.estimate` (`low`, `high`, `current`, `deposit`), else Rounds' `rounds.auth` (`estimateLow` or 80% of `estimate`, `bill`, `deposited`) when a census visit has no sheet. Against the LOW end (Daniel's rule): close from 80% of it (Rounds' `rdMoneyTone`), past the low end, past the high end. Owner update from `rounds.comms` (overdue past `intervalH`, default 12 h).
- **Money at risk**: charges minus deposit, never below zero, summed. **"Charges so far" is typed by staff on the estimate**, not added up from the sheet; the card shows when it was entered.
- **Authorizations running out**: Rounds' authorized hours (`rounds.auth.hours`) from admission; over, or within 12 h (`RD_AUTH_SOON_H`).
- Patients are named here (Money is the owner's alone; Insights still names none). The cards redraw when their figures change, but never while a target is being typed.

```
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc20,cc20-layout
```


## After changing Money's doctors' table or relief by month (cc21)
**Two more Money cards (Dec 11).** Daniel: "Add 5 and 6" (what each shift earns against what it costs; relief spend over time). `shiftWorth`, `reliefMonths` in `command/money-core.js`; `worthCard`, `reliefCard` in `command/money.js`. No rule changed.
- **Pravix doesn't keep the hour a charge was made** (a sheet's `charge_check.total` counts when the sheet closes), so "per shift" is by doctor: charges on the sheets a doctor was on (`patient.doctor`), against their hours on the published schedule in the weeks picked; for relief, against the schedule's own cost (`I.relief`: rates, overrides, approved bonuses). Matched by last name. Staff pay isn't in Pravix.
- **Relief, month by month**: every month the weeks touch through two months ahead; worked, still booked (from tomorrow), the schedule's monthly budget, charges on that month's relief doctors' cases. The bars are on the scale of the costliest month.
- Money's `load()` now reads `dsched_pub` for each of those months (it read two) and `dsched_private` for their years.

```
python3 _ci/stamp_command.py .
python3 _ci/run.py . --id cc21,cc21-layout
```


## What never leaves the build machine
- **`local_licensed.py`** needs the licensed Yakuri library. It runs when `YK_SEED` points at the licensed test release.
  - n177: Anesia's emergency drugs.
  - n239: Treatment's reference doses.
  - t256: one check of Yakuri's hold note.
- **`local_staff.py`** uses staff-only data in `private/`, such as who is off on each holiday. It covers n221 and n223.
- **Elsewhere, both are skipped and listed as skipped.** Without `YK_SEED`, every page gets `fixtures/yk_standin.json` instead: one drug name and no doses.
- **`mkci.py` builds `_ci/` without them.** It stops if anything licensed or staff-only would be copied.

## Notes
- **Nov 11 2026:** a note added to start a fresh GitHub Pages build. The build for the n356–n361 merge (ce6ce4e) failed to start during a GitHub Actions and Pages incident, and re-runs of it kept failing.
