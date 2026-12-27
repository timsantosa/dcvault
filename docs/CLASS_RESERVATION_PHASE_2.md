# Class Reservation — Phase 2 tasks

**Status:** Complete. Every task below has shipped.  
**Last updated:** 2026-12-26  
**Product rules:** [CLASS_RESERVATION_LATER_PHASES.md](./CLASS_RESERVATION_LATER_PHASES.md) — the L item is the rule. If this file and that item disagree, that item wins, then fix this file.  
**Dark launch:** [CLASS_RESERVATION_SYSTEM.md](./CLASS_RESERVATION_SYSTEM.md) — §18 is complete. Do not reopen it.  
**Screens:** [CLASS_RESERVATION_WIREFRAMES.md](./CLASS_RESERVATION_WIREFRAMES.md)  
**Credits:** [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md)

Phase 2 is the items whose **Phase** line is `Phase 2`. Each one is a session in this file. The skill `next-class-reservation-task` takes the first `[ ]` item, or the L id you name.

Work in order. Check off a task by changing `[ ]` to `[x]` and adding a completion note (date and what shipped). Update the L item and the wireframes when the behavior that shipped is different from what they say.

Phase 3 and later, `Later phase`, `unassigned`, and `Not doing` stay in the later-phases doc. They are not tasks here. L29 (lesson reserved notice) sits beside L30 and L31 in that doc and is **Later phase**, so it is not in this list.

---

## What is in Phase 2

| Order | Item | Ready | One session does |
| --- | --- | --- | --- |
| 1 | [L1](#l1--per-weekday-location) | Rules written | Each weekday can have its own location and address |
| 2 | [L47](#l47--schedule-window-follows-the-calendar) | Rules written | The calendar can move months beyond the current window |
| 3 | [L48](#l48--weekday-rows-start-on-the-series-start-day) | Rules written | Weekday rows and Add weekday follow the series start day |
| 4 | [L52](#l52--credit-chip-for-one-quarter) | Rules written | Chip counts are for one quarter |
| 5 | [L49](#l49--class-description-on-the-schedule) | Rules written | Agenda row shows the class description, two lines |
| 6 | [L51](#l51--dates-on-upcoming-classes) | Rules written | Upcoming classes groups each day under a sticky header |
| 7 | [L50](#l50--quarter-label-on-each-class) | Rules written | Agenda and class detail name the quarter of that date |
| 8 | [L53](#l53--show-the-reservation-note) | Rules written | Class detail and the attendees list show a saved note |
| 9 | [L26](#l26--progress-meter-current-and-next-quarter) | Rules written | Profile meter moves between this quarter and the next |
| 10 | [L54](#l54--package-name-on-the-admin-purchases-table) | Rules written | Registered Athletes shows the package name and grant size |
| 11 | [L56](#l56--notify-reserved-athletes-starts-off) | Rules written | The notify switch starts off, with one sentence under it |
| 12 | [L57](#l57--series-end-date-on-the-form) | Rules written | A repeating class needs an end date before the series is saved |
| 13 | [L58](#l58--capacity-label) | Rules written | The agenda row says `3 of 18`, or `Full` |
| 14 | [L59](#l59--progress-meter-color) | Rules written | The meter is green, yellow, or red by how many credits remain |
| 15 | [L60](#l60--red-date-headers) | Rules written | Day headers use the theme tint and accented text |
| 16 | [L61](#l61--coach-reserves-for-another-athlete) | Rules written, ask first | Staff add a real reservation for another athlete |
| 17 | [L62](#l62--groups-from-registration) | Shipped | A purchase can assign the groups needed to reserve |
| 18 | [L31](#l31--reservation-canceled-by-staff) | Shipped | Staff cancel posts one Notifications message |
| 19 | [L30](#l30--notify-coaches-on-reserve) | Shipped | Coaches are told when the flag is on |
| 20 | [L28](#l28--ask-for-help) | Shipped | Ask for help opens a conversation with DC Vault |
| 21 | [L63](#l63--active-status-from-credit-grants) | Shipped | Active status reads credit grants for the quarter, staff grants included |
| 22 | [L64](#l64--hidden-classes-stand-out-for-staff) | Rules written | Hidden badge on the row; month grid marks hidden classes with a × |
| 23 | [L65](#l65--staff-cancel-from-an-athletes-upcoming-classes) | Shipped | Staff cancel from an athlete's Upcoming |
| 24 | [L6](#l6--pole-selection-at-reserve) | Shipped | A weekday can require poles; the member picks one or more at reserve and can change poles and note until the cutoff |

L1, L47, L48, L52, L49, L51, L50, L53, L26, L54, L56, L57, L58, L59, L60, L61, L62, L31, L30, L28, L63, L64, L65, and L6 are done. L6 shipped in two sessions: the switch, poles at reserve, and showing them (2026-12-17), then editing poles and the note until the cutoff, which is L5 (2026-12-26). Phase 2 is complete. The website class calendar (L46) is the first Phase 3 item.

---

## Tasks

### L1 — Per-weekday location

- [x] **L1 — Per-weekday location**
  - Rule: [L1](./CLASS_RESERVATION_LATER_PHASES.md#l1-per-weekday-location). Screen: Flow G.
  - A series can give each weekday its own location and address, the same way it already gives each weekday its own start and end. A weekday left blank keeps the series location. Changing one date still overrides that date and does not rewrite the weekday.
  - A location change on a weekday uses the existing class-change notice for upcoming reservations on that weekday.
  - A single date can already be edited to a different place. This task adds the standing weekday location.
  - Unit-test how a date resolves its place: the weekday location, a blank weekday falling back to the series, and a single-date override winning.
  - Out of scope: Google Calendar sync (L37). Nothing pushes the weekday location to a calendar in this task. The next task is L47.
  - *Completion notes:* 2026-11-24. A weekday slot stores a location and address. A blank name keeps the series name and address together. One date still overrides that date, and saving it unchanged does not rewrite the weekday. A weekday place change uses the existing class-change notice. The form has one facility field, showing the open date's place. Saving this date stores it on that date. Saving the series stores it on the series when the field was changed. Each weekday row has an optional facility. The column add is the first statement in `server/db/migrations/class-reservation-v2.mysql`. Later phase 2 column changes append there.

### L47 — Schedule window follows the calendar

- [x] **L47 — Schedule window follows the calendar**
  - Rule: [L47](./CLASS_RESERVATION_LATER_PHASES.md#l47-schedule-window-follows-the-calendar). Screen: Flow A. Phase 1’s “about 11 weeks ahead” sentence in that flow is what this task replaces.
  - Anyone on the app calendar can move to a class five or six months out. The app keeps loaded classes in memory and asks for more as the person moves.
  - A fetch never leaves a month half loaded. If the range touches a month, that whole month is included before the month grid shows it.
  - Ask for about 60 days of new classes, then extend both ends to the first and last day of the months that span covers. A request still cannot be longer than 92 days. Three whole months fit. A longer span is more than one request, and the grid waits until each of those months is complete.
  - The loaded set is the union of those fetches. Moving near either end fetches the next chunk in that direction and adds it. Months already loaded stay.
  - Choosing a date outside the loaded set fetches around that date: 14 days before it and about 60 days after it, then out to whole months. It does not first load every month between today and that date.
  - Moving into a gap between two loaded stretches fetches those missing months. A refresh uses the calendar’s selected date when that date is not today, and loads the window around that date.
  - Attendance older than the loaded window stays on class history.
  - Put the range rules in one pure function and unit-test them: whole months, the 92-day cap, a jump that does not fill the months in between, a gap, and a refresh around the selected date. The schedule screen calls that function. The class list already rejects a range longer than 92 days.
  - This is the largest ready task. If it does not fit one session, stop and name the smallest slice that is still manually testable. Do not start a later task in its place.
  - Out of scope: the quarter chip (L52), the website calendar (L46), the public Google Calendar (L37, L39), and class history.
  - *Completion notes:* 2026-11-24. The app keeps loaded classes and asks for more as the person moves. A fetch is whole months, at most 92 days, starting from 14 days before a date through 60 days after it. The edge of what is loaded asks for the next 60 days that way. A date further out loads the window around that date and skips the months in between until the person moves into the gap. The header refresh drops what was only in memory and loads the window around the selected date. Leaving the tab and coming back reloads that window and keeps the other months. The month grid reaches 2 months back and 6 months ahead from the day the schedule opens. The week strip and class loading still follow the selected date past that. The next task is L48.

### L48 — Weekday rows start on the series start day

- [x] **L48 — Weekday rows start on the series start day**
  - Rule: [L48](./CLASS_RESERVATION_LATER_PHASES.md#l48-weekday-rows-start-on-the-series-start-day). Screen: Flow G.
  - On a new repeating class, the day rows and the weekday picker start on the weekday of the series start date, then the rest of the week, wrapping after Saturday. Wednesday starts Wednesday, not Sunday. Add weekday picks the next free day in that same order.
  - Changing the series start date does not move days already chosen. The picker order follows the new start date. Saved weekday numbers stay as they are. Sunday is still 0.
  - Unit-test the order. The form already has a first row set to the selected date’s weekday; this task changes the picker and Add weekday, and stops the rows sorting back to Sunday-first.
  - Out of scope: weekday locations (L1), and the next task.
  - *Completion notes:* 2026-11-24. Day rows, the weekday picker, and Add weekday follow the series start day and wrap after Saturday. Changing the start date reorders that list. Weekday numbers already chosen stay as they are, and Sunday is still 0. Saved slots stay in Sunday-through-Saturday order. Turning Repeat back on re-sorts existing rows the same way. The next task is L49.

### L52 — Credit chip for one quarter

- [x] **L52 — Credit chip for one quarter**
  - Rule: [L52](./CLASS_RESERVATION_LATER_PHASES.md#l52-credit-chip-for-one-quarter). Screens: schedule chip, class detail chip, cancel preview, Upcoming classes. Credits: [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md).
  - The chip’s remaining count and reserved count are for one quarter. Remaining is the unused balance of grants that cover that quarter. Reserved is upcoming reservations whose class date falls in that quarter. The expiring line counts only credits inside that same quarter. Unlimited for that quarter stays `Unlimited · N reserved`, then the quarter name.
  - The quarter on the schedule and on Upcoming classes is the quarter of the day selected on the calendar. Moving to a day in another quarter switches the chip. Class detail uses the quarter of that class date. The chip names the quarter after the counts: `7 remaining · 8 reserved · Winter 2026`. The words `remaining` and `reserved` stay where they are.
  - Website purchases and staff grants both count. A winter reservation is not counted on a fall chip.
  - Unit-test the quarter filter: remaining, reserved, expiring, and unlimited. One function. The schedule, class detail, cancel preview, and Upcoming classes all use its text.
  - Out of scope: the profile meter (L26), configurable season dates (L21), and the next task.
  - *Completion notes:* 2026-11-27. `creditChip` replaces `summarizeCredits` and `formatCreditChip`. Pass `from` and `to` to limit the counts to that range, and an optional name that leads the text: `Winter 2026 · 7 remaining · 8 reserved · 4 expire Feb 28`. No dates keeps the unscoped line, which is what staff credits still shows. The schedule and Upcoming use the selected day's quarter. Class detail and the cancel preview use the class date. The profile meter uses the current quarter and leaves the name off. A grant that overlaps two quarters shows its balance on both. The next task is L49.

### L49 — Class description on the schedule

- [x] **L49 — Class description on the schedule**
  - Rule: [L49](./CLASS_RESERVATION_LATER_PHASES.md#l49-class-description-on-the-schedule). Screen: Flow A.
  - The agenda row shows the class description, truncated to two lines. The class detail screen keeps the full description. No description adds no line.
  - This is the class description. The row already shows the class note when one is set. Both can show. The month grid stays dots only.
  - Out of scope: the reservation note (L53), and the next task.
  - *Completion notes:* 2026-11-27. The agenda row shows the class description under the place and above the class note, two lines. No description adds no line. Class detail still shows the full description. Upcoming classes uses that same row, so the description shows there too. The month grid is unchanged. The next task is L51.

### L51 — Dates on Upcoming classes

- [x] **L51 — Dates on Upcoming classes**
  - Rule: [L51](./CLASS_RESERVATION_LATER_PHASES.md#l51-dates-on-upcoming-classes). Screen: Flow E2.
  - Upcoming classes groups this athlete’s reservations under sticky day headers, in the same form as the schedule’s day headers (`Tuesday, Dec 2`). Today is `Today, Tuesday, Dec 2`. Several classes on one day share that header. The card starts with the time.
  - The schedule list already groups rows under those headers. This task does not change them.
  - Out of scope: the quarter label (L50), and the next task.
  - *Completion notes:* 2026-11-29. Upcoming classes groups reserved rows under the schedule’s day header, one per date, and the header sticks while that day’s cards scroll. The card still starts with the time. The next task is L50.

### L50 — Quarter label on each class

- [x] **L50 — Quarter label on each class**
  - Rule: [L50](./CLASS_RESERVATION_LATER_PHASES.md#l50-quarter-label-on-each-class). Screens: Flow A agenda and class detail.
  - The agenda row and the class detail screen name the quarter that class date falls in. Seasons stay the fixed phase 1 dates: winter Dec–Feb, spring Mar–May, summer Jun–Aug, fall Sep–Nov. The label is the season and the year that season starts, such as `Fall 2026` or `Winter 2026` (Dec 2026 through Feb 2027).
  - The quarter comes from the class date, not from the athlete’s package. Two classes on the same day share a label. The month grid does not add the label.
  - Unit-test the label for a date, including a December date whose winter runs into the next calendar year. Use the existing season helper. Do not add a second clock, and do not make the dates configurable (that is L21, Phase 5).
  - Out of scope: the chip text (L52), and the next task.
  - *Completion notes:* 2026-11-30. Each schedule session includes the quarter of its date, from the existing season window. The agenda row shows that name under the title, and class detail shows it under the date. December and the following January are both Winter of the December year. The schedule Upcoming list uses the same row. The month grid and the credit chip are unchanged. The next task is L53.

### L53 — Show the reservation note

- [x] **L53 — Show the reservation note**
  - Rule: [L53](./CLASS_RESERVATION_LATER_PHASES.md#l53-show-the-reservation-note). Screens: class detail, and the attendees list.
  - On class detail, the selected athlete’s reservation note shows as text when that class is already reserved and the note is not empty. It is not an editor. The class note stays the class note.
  - The attendees list shows that same note under the athlete’s name when it is not empty. Anyone who can open that list can read it. It is not editable there.
  - The note is already stored on the signup. Phase 1 does not put it on the schedule payload. This task adds it there, or on the attendees payload, only as far as those two screens need it.
  - Before reserve, the optional note field stays editable. An empty note adds no line.
  - Out of scope: editing the note after reserve (L5, Phase 4), bulk notes (L9), and the next task.
  - *Completion notes:* 2026-11-30. Class detail shows this athlete’s saved note as text under “Note from athlete” when the class is reserved and the note is not empty. The attendees list shows that note under the name. A blank note adds no line. The class note and the pre-reserve editor are unchanged. The agenda row does not show the reservation note. The next task is L26.

### L26 — Progress meter, current and next quarter

- [x] **L26 — Progress meter, current and next quarter**
  - Rule: [L26](./CLASS_RESERVATION_LATER_PHASES.md#l26-progress-meter-current-and-next-quarter). Screen: Flow E1.
  - Small arrows sit on the left and right of the quarter label. The right arrow shows the next quarter. The left arrow returns to the current quarter. The arrow that has nowhere to go is disabled. A horizontal swipe moves between those same two quarters. No earlier quarter, and no quarter past the next one.
  - The block opens on the current quarter. If no grant covers the current quarter and a grant covers the next quarter, it opens on the next quarter. Running out of credits does not by itself switch quarters. If neither quarter has a grant, it stays on the current quarter and keeps today’s empty state.
  - The meter, attended count, remaining, reserved, and the expire line all follow the quarter on screen. Remaining and reserved use the L52 quarter balance. Tapping the block still opens class history. Unlimited and “No classes this quarter” stay as they are for whichever quarter is showing.
  - Unit-test which quarter opens, and which arrow is disabled. Do not add a third quarter.
  - Out of scope: class history’s existing quarter filter, and the next task.
  - *Completion notes:* 2026-11-30. The progress response includes the next quarter and `openOn`. The block opens on the next quarter only when no grant window overlaps this quarter and one overlaps the next. A used-up grant, a removal, and a grant that ended earlier this quarter still overlap, so those stay on the current quarter. Chevrons and a horizontal swipe move between those two quarters. The disabled chevron stays visible. Tapping still opens class history on its current default. The next task is L31.

### L54 — Package name on the admin purchases table

- [x] **L54 — Package name on the admin purchases table**
  - Rule: [L54](./CLASS_RESERVATION_LATER_PHASES.md#l54-package-name-on-the-admin-purchases-table). No member screen. Credits: [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md) §5. The stored `membership` value is `pkg:<id>`.
  - The website admin panel’s Registered Athletes table shows the package name and how many credits the purchase gave. The count is the grant created for that purchase, so a later edit to the package does not change an old row. Unlimited stays the word Unlimited.
  - The stored value stays `pkg:<id>`. Checkout and the credit grant keep parsing that exact shape. A row that is not `pkg:<id>`, including the older `8classes` values, keeps the stored text.
  - Unit-test the label: package name plus that grant’s count, Unlimited, a missing package, and a non-`pkg:` value left as stored.
  - Out of scope: writing a different membership string, the app, and the next task.
  - *Completion notes:* 2026-12-01. The Registered Athletes membership cell shows the package’s current name and that purchase’s grant: `Open 8 · 8`, or `Open 8 · Unlimited`. A missing package, a purchase with no grant, and older values such as `8classes` stay as stored. `membership` is still `pkg:<id>`. The quarter chart and the membership breakdown still read that stored value. The next task is L31.

### L56 — Notify reserved athletes starts off

- [x] **L56 — Notify reserved athletes starts off**
  - Rule: [L56](./CLASS_RESERVATION_LATER_PHASES.md#l56-notify-reserved-athletes-starts-off). Screens: Flow G3 and Flow G5.
  - The save and cancel sheets open with **Notify reserved athletes** off. Creating a class already saves without that notice. Staff can still turn the switch on. The optional message shows only while it is on.
  - Under the switch, including while it is off: people reserved on a changed date get one message. Time, date, place, and cancel count. Past dates are skipped.
  - The switch still appears only when that save changes the time, date, or place for the scope they pick, and on cancel. Choosing the other scope shows or hides it. The sentence does not change who is told. The switch is not stored.
  - Out of scope: notifying coaches when someone reserves (L30), and the next task.
  - *Completion notes:* 2026-12-06. The save and cancel sheets open with Notify reserved athletes off. The sentence under the switch says who gets one message. Creating a class still saves without a notice. The next task is L57.

### L57 — Series end date on the form

- [x] **L57 — Series end date on the form**
  - Rule: [L57](./CLASS_RESERVATION_LATER_PHASES.md#l57-series-end-date-on-the-form). Screen: Flow G.
  - A repeating class needs an end date before the app saves the series, including a new series. Saving one date does not require an end date and does not write one. A class that does not repeat still has no end date.
  - The server still accepts a series with no end date.
  - Unit-test the form payload: a repeating create and a series update reject a blank end date. A one-date update and a non-repeating class still allow none.
  - Out of scope: changing the server rule, and the next task.
  - *Completion notes:* 2026-12-06. A repeating create and a series save require an end date. Saving one date, and a class that does not repeat, still allow none. The server still accepts a series with no end date. The next task is L58.

### L58 — Capacity label

- [x] **L58 — Capacity label**
  - Rule: [L58](./CLASS_RESERVATION_LATER_PHASES.md#l58-capacity-label). Screens: Flow A agenda and class detail.
  - The agenda row shows `3 of 18` on the right of the time, or `Full` when spots taken are at least the capacity. Class detail says `Full` in that case, and otherwise keeps `6 of 18 spots taken`.
  - Unit-test the label: spots remaining, exactly full, and taken above capacity.
  - Out of scope: the profile meter (L59), and the next task.
  - *Completion notes:* 2026-12-06. The agenda row shows `3 of 18`, or `Full` when no spots remain. Class detail says `Full` in that case and otherwise keeps `6 of 18 spots taken`. The next task is L59.

### L59 — Progress meter color

- [x] **L59 — Progress meter color**
  - Rule: [L59](./CLASS_RESERVATION_LATER_PHASES.md#l59-progress-meter-color). Screen: Flow E1.
  - The arc is green when the quarter is unlimited or at least two thirds of the purchased credits remain. Yellow when at least one third remain and fewer than two thirds. Red below that, including none left. Yellow and red are the meter colors, not warning, gold, or destructive. No gradient.
  - Unit-test the color: unlimited, two thirds, just under two thirds, one third, and below one third.
  - Out of scope: which quarter is showing (L26), and the next task.
  - *Completion notes:* 2026-12-06. The arc is green at two thirds or more remaining, yellow from one third up to that, and red below that. Unlimited stays green. The next task is L60.

### L60 — Red date headers

- [x] **L60 — Red date headers**
  - Rule: [L60](./CLASS_RESERVATION_LATER_PHASES.md#l60-red-date-headers). Screens: Flow A and Upcoming classes.
  - Day headers use the theme tint as the background and accented text for the letters. Light mode is red with white letters. Dark mode is white with black letters. Upcoming classes uses the same header.
  - Out of scope: the month grid, and the next task.
  - *Completion notes:* 2026-12-06. Day headers use the theme tint and accented text. Light mode is red with white letters. Dark mode is white with black letters. Upcoming classes uses the same header. The next task is L61.

### L61 — Coach reserves for another athlete

- [x] **L61 — Coach reserves for another athlete**
  - Rule: [L61](./CLASS_RESERVATION_LATER_PHASES.md#l61-coach-reserves-for-another-athlete). This is the next task after L56–L60. L12 stays unassigned.
  - Staff with `manage_classes` add a reservation from the attendees screen, beside Walk-in, including a future class. It is a real signup (`walkIn` false) and spends a credit the same way a member reserve does. A shortfall uses the same add-credit step as a walk-in.
  - The reservation cutoff, a full class, and group or age eligibility do not reject it. A canceled class, a view-only class, and someone already on that date still do.
  - Out of scope: a separate override with a confirmation and an audit log (L12), and the next task.
  - *Completion notes:* 2026-12-06. **+ Reserve** on the attendees screen, for `manage_classes`. Cutoff, a full class, and eligibility do not block it. A shortfall can add credits when staff have `manage_credits`, then reserve. Close does neither. The next task is L62.

### L62 — Groups from registration

- [x] **L62 — Groups from registration**
  - Rule: [L62](./CLASS_RESERVATION_LATER_PHASES.md#l62-groups-from-registration). Credits: [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md). The open question is PRD §16 item 2.
  - A Fly Kids or All Ages purchase should let that athlete reserve without an admin setting groups. An empty profile still counts as Open / All Ages for eligibility, and nothing is saved, so a Fly Kids class stays closed.
  - **Ask once before planning.** Whether `classPackages` gets an optional training group, and whether an empty profile should take groups from the latest purchase or a later credit grant on the associated athlete. Do not invent the write path.
  - Out of scope: the next task.
  - *Completion notes:* 2026-12-13. A catalog purchase adds training groups by its package group: Fly Kids adds Fly Kids and Open / All Ages, and every other group adds Open / All Ages. The mapping is hard-coded in `server/lib/purchaseTrainingGroups.js`. Those groups are added when a profile is already linked, when a profile is created or linked to that athlete, and when a profile is auto-linked to the matching athlete. Creating a profile also saves Open / All Ages. A profile that still has no groups keeps the unsaved fallback. Existing groups are not removed. A member only receives purchase groups from an athlete on their own account. The next task is L31.

### L31 — Reservation canceled by staff

- [x] **L31 — Reservation canceled by staff**
  - Rule: [L31](./CLASS_RESERVATION_LATER_PHASES.md#l31-reservation-canceled-by-staff). Screens: Flow K, and staff cancel on the attendees row.
  - One message in that athlete’s Notifications conversation when staff cancel their reservation. Phase 1 already deletes the signup and returns the credit, including after the cancellation cutoff, and sends nothing.
  - Use the same Notifications thread as the class-change and credit notices. The athlete can read it and cannot reply. A member cancel does not send this message.
  - Out of scope: L29 (lesson reserved notice, Later phase), L30, email and SMS (L34), and the next task.
  - *Completion notes:* 2026-12-16. A staff cancel of someone else's reservation posts one message in that athlete's Notifications conversation: `Your reservation for Open Vault on Aug 25 at 4:00 PM was canceled. 1 class was returned.` The credit sentence counts only credits the reservation still held, and is left out when none were. It ends with View class. There is no note field and no switch. A member cancel, and a staff member canceling a profile on their own account, send nothing (`cancelAccess` returns `notify`). The app sends the selected profile as `senderAthleteProfileId`, checked the same way as credit notices. A failed send does not undo the cancel. The attendees confirm says the athlete gets a message. Also fixed: since L62 every cancel returned 500, because `cancelReservation` passed an undefined `permissions`. The next task is L30.

### L30 — Notify coaches on reserve

- [x] **L30 — Notify coaches on reserve**
  - Rule: [L30](./CLASS_RESERVATION_LATER_PHASES.md#l30-notify-coaches-on-reserve). The flag is already on the class form (Flow G) and is stored. It does not send.
  - When `notifyCoachOnReserve` is on, tell the coaches listed on that class that someone reserved. The coach list is the series coaches, unless that date has its own list. An empty coach list sends nothing.
  - **Ask once before planning.** L30 says to tell the coaches and does not say which thread. Do not invent a channel. The question is whether each coach gets one message in their own Notifications conversation (the same private thread the other automated notices use) or somewhere else. Wait for the answer.
  - Out of scope: the member picking a coach (L28), the lesson-reserved notice (L29), and the next task.
  - *Completion notes:* 2026-12-17. Asked first: each coach gets one message in their own Notifications conversation. When the date's `notifyCoachOnReserve` is on, each coach on that date (the date's own list, else the series coaches) gets `QA Athlete reserved Open Vault on Aug 25 at 4:00 PM.` then View class. It is sent as the reserved athlete. A member reserve and a staff reserve for another athlete (L61) both send. The reserved athlete, and any coach profile owned by the person who made the reserve, are left out. A coach id listed twice is sent once. It is sent after the 201, and a failed send is logged and does not undo the reservation. Cancel sends nothing to coaches. No app change. Seen in the app: View class needs `reserve_classes`, which coaches did not have, so the Base role now has it (it is on for everyone in production). The next task is L28.

### L28 — Ask for help

- [x] **L28 — Ask for help**
  - Rule: [L28](./CLASS_RESERVATION_LATER_PHASES.md#l28-ask-for-help). Screens: class detail (A2) and the More menu.
  - Rewritten 2026-12-17: the client does not want members messaging coaches. Ask for help opens a normal direct conversation with the DC Vault admin profile (id 2) instead. The member does not need `manage_conversations`. The Notifications thread stays read-only.
  - Reuse the existing conversation. Do not add a messaging system.
  - Out of scope: messaging coaches, L30’s automatic notice, replying inside Notifications, and the next task.
  - *Completion notes:* 2026-12-17. Asked first: no greeting is posted from the admin, because a thread on every tap would crowd his inbox. The member writes first. **Ask for help** on class detail and in More → Account opens the member's direct conversation with profile 2 when one exists (the conversation list is loaded first if it isn't yet). Otherwise it opens the existing new-conversation screen to DC Vault with help text that is not sent, naming the class and date when opened from a class. The first send creates the conversation through the existing `getOrCreateDirectConversation`, which reuses a thread the app did not know about. Hidden when profile 2 is selected. App only: `constants/Help.ts`, `utils/messages/helpPrompt.ts`, `components/messages/useAskForHelp.ts`, an optional `helpPrompt` on `navigateToOrCreateConversation` and the draft banner. Known, not from this change: for a moment after the first send the header shows "undefined undefined" until the conversation loads, because `POST /conversations` returns participants without names. Follow-up the same day: from a class, the message box starts with `About All Ages on Thursday, Dec 17, 3:00 PM – 5:00 PM: ` (new or existing conversation), so the admin sees the class. `navigateToOrCreateConversation` takes an options object (`dismissToConversationsList`, `helpPrompt`, `draftMessage`). The More menu header now has the messages button, like the other tabs. The message box has focus when a new conversation opens, or when it opens with prefilled text, with the cursor at the end (`autoFocus` on `ConversationInput`; this also applies to the profile Message button's new conversation). The next task is L63.

### L63 — Active status from credit grants

- [x] **L63 — Active status from credit grants**
  - Rule: [L63](./CLASS_RESERVATION_LATER_PHASES.md#l63-active-status-from-credit-grants). Credits: [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md) §3, §4, §10.
  - An athlete is active when a grant covers the current quarter, or `alwaysActiveOverride` is set. Staff grants count. `staff_remove` rows and grants created with quantity 0 do not. A used-up grant still counts.
  - **Check first.** Query whether purchases that make someone active today have no grant. If some do, keep the purchase rule as a second path and name those rows. Ask before dropping it.
  - Replace both copies of the rule (`isAthleteProfileActive` in `server/utils/rankingUtils.js`, and the `allTime` filter in `athletesController.js`) with one pure function in `server/lib/`. The list filter loads grants for the quarter in one query, not one per athlete.
  - Unit-test: a staff grant alone, a purchase grant, a next-quarter grant (not active yet), a grant ended earlier this quarter, a used-up grant, `staff_remove` only, the override, and last January's winter purchase no longer counting in December.
  - Update CREDIT_INVENTORY §10, which says a staff grant alone does not make someone active.
  - Out of scope: configurable season dates (L21), and the next task.
  - **Done 2026-12-17.** New `server/lib/activeStatus.js` (grant path, plus a separate purchase path with the year fixed, kept because some purchases have no grant). `isAthleteProfileActive` and the rankings `allTime=false` filter both use it. The list filter makes one grant query and one purchase query. `isPurchaseActiveForCurrentYear` is removed. CREDIT_INVENTORY §10 is updated. Tests: `server/__tests__/activeStatus.test.js`, `activeStatus.db.test.js`. Follow-up, not done: the per-profile loops in `messagesUtils`, `polesController`, and `athleteRankingCache` still check one profile at a time (now 2 queries each).

### L64 — Hidden classes stand out for staff

- [x] **L64 — Hidden classes stand out for staff**
  - Rule: [L64](./CLASS_RESERVATION_LATER_PHASES.md#l64-hidden-classes-stand-out-for-staff). Screens: Flow A agenda and month grid, class detail, Upcoming classes.
  - A hidden class row shows a `Hidden` badge with an eye-off icon beside the title, past or not. Class detail shows it too. It replaces the `Hidden from members` line in `ClassScheduledEventRow`.
  - Month markers: filled dot is not reserved, star is reserved, open ring is hidden. A reserved hidden class is a star. `dayMarkers` in `utils/classes/memberSchedule.ts` keeps a dot and a ring apart when one color has both.
  - Unit-test `dayMarkers`: unreserved, reserved, hidden, reserved hidden, and a published and a hidden class in one color on one day.
  - Update Flow A in the wireframes, which still says ring is not reserved and dot is reserved.
  - Out of scope: the website calendar (L46), and the next task.
  - *Completion notes:* 2026-12-17. Asked first: the badge uses the `warning` / `warningBackground` palette keys (amber pill, both modes), and markers stay one per color. New `components/classes/HiddenBadge.tsx` (eye-off icon + `Hidden`) sits beside the title in `ClassScheduledEventRow` (schedule and Upcoming, past rows too) and under the heading on class detail. Both `Hidden from members` lines are gone. `dayMarkers` returns `{ color, kind: 'reserved' | 'open' | 'hidden' }`: per color one hollow ring, filled when any class in that color is reserved, plus one × when that color has an unreserved hidden class. A reserved hidden class is a filled dot. Follow-up the same day: a star for reserved was tried and dropped (too small to tell from a dot, client feedback), so reserved and not reserved stay filled dot and open ring. Eye-off, vertical and horizontal lines were tried for hidden; the client picked an 11pt × (Ionicons `close`) in a fixed 11pt box with a matching line height, so the glyph is not clipped and centers on the dots. App only. Seen in the app as qa-admin and qa-athlete, light and dark. The next task is L65.

### L65 — Staff cancel from an athlete's Upcoming classes

- [x] **L65 — Staff cancel from an athlete's Upcoming classes**
  - Rule: [L65](./CLASS_RESERVATION_LATER_PHASES.md#l65-staff-cancel-from-an-athletes-upcoming-classes). Screen: team tab, `team/[athleteProfileId]/upcoming.tsx`.
  - With `manage_classes`, each reserved row has Cancel. Same confirm and request as staff cancel on the attendees row, so the L31 message is sent. Without it, the screen is unchanged.
  - *Changed 2026-12-27:* the canceled row no longer stays with Reserve. The list reloads after a cancel, the same as the member's own.
  - A canceled row stays, marked `Canceled by staff`, with **Reserve**. Reserve is the L61 staff reserve, including the add-credit step. The row is gone on the next load or pull to refresh.
  - Unit-test what the row shows: reserved with permission, reserved without, canceled by staff, and reserved again.
  - Out of scope: the member's own Upcoming classes, L55, and the next task.
  - *Completion notes:* 2026-12-17. With `manage_classes`, each reserved row on `team/[athleteProfileId]/upcoming.tsx` has Cancel on the right, the same placement as the schedule row. It opens the attendees confirm and calls the same cancel request, so the credit returns and the L31 message is sent. The row stays as `Canceled by staff` with Reserve, which loads that athlete's credit offer for the date (`getSignupCandidates` with `athleteProfileIds`) and runs the L61 staff reserve, add-credit step included. A canceled class and a row with no series have no button. Reserve also needs `manage_classes`. The upcoming response now has the athlete's `firstName` and each row's `creditCost` and `dollarCost` (the class's listed price, the same number the attendees confirm uses), because the date can be outside the loaded member schedule. Shared pieces pulled out: `components/classes/StaffCancelModal.tsx` (attendees row and Upcoming) and `components/classes/SignupStepModal.tsx` (+ Add Reservation, Walk-in, and Upcoming Reserve). Row state is `upcomingRowAction` in `utils/classes/rosterStaff.ts`. The team tab has no member-schedule provider, so the Calendar tab picks up a cancel made here on its next refresh. Tests: `__tests__/utils/rosterStaff.test.ts`, `__tests__/api/ClassHistoryService.test.ts`, `server/__tests__/classHistory.test.js`. Seen in the app as qa-admin (light and dark) and qa-athlete (Notifications). The next task is L6.

### L6 — Pole selection at reserve

- [x] **L6 — Pole selection at reserve**
  - Rule: [L6](./CLASS_RESERVATION_LATER_PHASES.md#l6-pole-selection-at-reserve), which also covers [L5](./CLASS_RESERVATION_LATER_PHASES.md#l5-update-a-reservation-note). Screens: Flow G (weekday rows), A2 class detail and A3 reserve, the attendees list (F2).
  - **Class form.** Each weekday row gets a **Require pole selection** switch, off by default. Store it on `classSeriesSlots` beside the L1 weekday location (`requirePoleSelection` BOOLEAN NOT NULL DEFAULT 0), and append the column to `server/db/migrations/class-reservation-v2.mysql`. A one-date edit can override it for that date the same way L1 overrides the place. A class that does not repeat has the same switch for its one date.
  - **Reserve.** When the date requires it, the member sees a pole form before the reservation is confirmed. At least one pole is required. **Add another pole** adds a row, and a row can be removed. The form says that poles are not guaranteed. The server rejects a member reserve with no pole on a date that requires one.
  - **Picker.** Reuse the pole selector inside `components/jump/PoleFormView.tsx` (from `JumpHardMetricsView`): pick a DC Vault pole from `usePoleService().getPoles()`, or enter brand, length, and weight. Pull the selector out so the reserve form does not get flex and grip. Do not build a second picker.
  - **Storage.** A new nullable JSON column `poles` on `classReservations`: an ordered array of `{ poleId?, brand, lengthInches, weight }`, copied at save time so a later catalog edit does not change it. The note stays free text and is not used for poles.
  - **Note limit.** The note gets a maximum length in the app input and on the server (500 characters unless the user picks another number). `note` is `TEXT` (64 KB), so the column itself is not the limit. The limit keeps notes readable on the attendees list.
  - **Edit until the cutoff.** On a reservation they hold, the member can change poles and the note until the class's reservation cutoff (`reservationCutoffMinutes`). After the cutoff both are read-only. Removing the last pole on a date that requires one is rejected. This is L5.
  - **Show.** Class detail shows the selected poles under Note from athlete (L53). The attendees list shows them under the name, for anyone who can open that list.
  - **Ask once before planning.** (1) Whether a member may enter their own pole, or only DC Vault poles. (2) The exact "not guaranteed" sentence. (3) The note length, if not 500. (4) Whether staff reserve (L61) and walk-in also require a pole. Until the user answers, assume they do not.
  - A reservation made before the switch was turned on keeps working with no poles. The member can add them until the cutoff.
  - Unit-test: the flag for a date (weekday, one-date override, off by default), pole list validation (required with none, empty row, several poles, bad shape), the edit window before and after the cutoff, and the note length.
  - If this does not fit one session, stop and name the smallest manually testable slice (the switch and server rule first, then the app form). Do not start a later task in its place.
  - Out of scope: ranking poles (L7), a pinned pole (L8), pushing poles across a series (L9), staff editing a member's poles, and the website calendar (L46, Phase 3).
  - **Answers (2026-12-17).** (1) Members may pick a DC Vault pole or enter their own; `RESERVE_ALLOWS_CUSTOM_POLE` in `utils/classes/reservationPoles.ts` (passed to the form as `allowCustom`) turns custom poles off. (2) "Pole requests help coaches plan. We can't guarantee a specific pole will be available." (3) Note limit stays 500 (`NOTE_LIMIT`, already on the server). (4) Staff reserve asks for poles but has **Skip**; walk-in never asks.
  - **Split into two sessions** (too big for one):
    - [x] **Session 1 — switch, storage, reserve, show.**
      - *Completion notes:* 2026-12-17. Schema: `classSeriesSlots.requirePoleSelection`, `classSeries.requirePoleSelection` (used only by a class that does not repeat; a repeating series always stores false), and `classReservations.poles` JSON, appended to `class-reservation-v2.mysql`. The flag for a date is the one-date override, else the weekday slot, else the series value (`requiresPoles` in `server/lib/classSchedule.js`; `requirePoleSelection` is an override field like the L1 place). The class form has the switch on each weekday row, on a class that does not repeat, and on a one-date edit. `readPoles` in `server/lib/reservations.js` checks the list: up to 5 poles, each a brand matched to the jump brand list (an unknown brand is saved as `Other`), a positive length and weight, an optional positive `poleId`; extra keys dropped; an empty list is null. A member reserve on a flagged date needs at least one pole (`Choose at least one pole.`); a staff reserve accepts none. The member schedule returns `requirePoleSelection` and this athlete's `reservationPoles`; the attendees list and Upcoming return `poles`. App: `PoleSelector` pulled out of `components/jump/PoleFormView.tsx` with an `allowCustom` prop; `components/classes/ReservePolesForm.tsx` (disclaimer, rows with Remove, **Add another pole**, Back, optional Skip) renders inside the existing reserve modal as its first step, so a priced class shows poles, then the price confirm, in one modal. Staff + Add Reservation and Upcoming Reserve (`SignupStepModal`) ask with Skip; walk-in does not ask. Lengths are rounded to 0.01 in before saving (the ft/in field converts through meters). Class detail shows **Poles** under Note from athlete; the attendees row shows `Poles: …`. Found in verify and fixed: two ModalViews swapped in one render left the second unshown on iOS, so each flow now uses one ModalView. Tests: `server/__tests__/classSchedule.test.js`, `reservations.test.js`, `memberSchedule.test.js`, `checkIn.test.js`, `classHistory.test.js`; `__tests__/utils/reservationPoles.test.ts`, `classForm` tests. Seen in the app as qa-admin and qa-athlete, light and dark (`qa-evidence/2026-12-17-l6-pole-selection/`).
    - [x] **Session 2 — edit until the cutoff (L5).** The member changes poles and the note on a reservation they hold until `reservationCutoffMinutes`; read-only after. A flagged date keeps at least one pole. A reservation made before the switch was on can add poles. Add the note `maxLength` (500) to the app input. Unit-test the edit window before and after the cutoff.
      - *Completion notes:* 2026-12-26. Class detail has **Edit note and poles** (**Edit note** when the date does not ask for poles and none are saved) while the reservation can be edited. It opens **Edit reservation** with the saved note and poles; Save replaces both. No schema change. `POST /mobileapp/user/reservations/update` needs `reserve_classes` and the caller's own profile, and writes only `note` and `poles`: the credit, payment status, spot, and coach notices do not change. `reservationEditBlock` in `server/lib/reservations.js` (canceled, view only, past the reservation cutoff) is used by the save and by the schedule's `canEditReservation`, so the app does no cutoff math. The last pole cannot be removed on a date that requires poles. A reservation that never had poles (made before the switch, or staff skipped) can save a note alone or add poles. Poles saved on a date that no longer requires them can be changed or cleared. A refused late save keeps the form open and reloads the schedule. App: `components/classes/EditReservationModal.tsx` reuses `ReservePolesForm` (`initialPoles`, `required`, `showPoles`, `children`); `ReservationNoteInput.tsx` is the one note input, used at reserve too. The reserve input already had the 500 limit; it is now `RESERVATION_NOTE_LIMIT`. Tests: `reservations.test.js`, `memberSchedule.test.js`, `reservationsController.db.test.js`, `__tests__/utils/reservationPoles.test.ts`. Seen in the app as qa-admin and qa-athlete, light and dark (`qa-evidence/2026-12-26-l6-edit-poles-note/`).

---

## Not in this list

These are in the later-phases doc and are not Phase 2 work:

- Phase 3: L46 (first), L11, L17, L18, L32, L37, L55
- Phase 4: L4, L7, L8, L22, L33
- Phase 5: L20, L21, L34, L35, L39
- Later phase, still unscheduled: L10, L13, L14, L16, L19, L23, L24, L25, L27, L29, L36, L38, L40, L41, L42, L44, L45
- Unassigned: L9, L12
- Not doing: L2, L3, L15, L43
