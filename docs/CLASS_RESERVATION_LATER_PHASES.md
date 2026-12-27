# Class Reservation — Later Phases

**Status:** Phases filled in 2026-11-22. `unassigned` still needs a phase.  
**Last updated:** 2026-12-26  
**Phase 1 (dark launch):** [CLASS_RESERVATION_SYSTEM.md](./CLASS_RESERVATION_SYSTEM.md)  
**Phase 2 sessions:** [CLASS_RESERVATION_PHASE_2.md](./CLASS_RESERVATION_PHASE_2.md) — build order for the `Phase 2` items. This file stays the rule.  
**Screens for phase 1:** [CLASS_RESERVATION_WIREFRAMES.md](./CLASS_RESERVATION_WIREFRAMES.md)  
**Credit schema:** [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md)

This file is the list after the dark launch. Phase 1 stays in the PRD. The **Phase** line on each item is the assignment. `unassigned` means it still needs one.

Three labels say how ready an item is:

- **Rules written** — the behavior below is enough to build without a new product decision.
- **Named only** — the old Phase 2+ list names it. The workflow is not specified. Assigning a phase still needs a short product pass before anyone builds it.
- **Not decided** — explicitly parked. Putting it in a phase means choosing to build it.

The order below is by area, not by priority. Credit schema constraints stay in [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md) §9 and §11. This file is the product rule.

Tasks 13.1 and 13.2 are done. They are the dark-launch test pass and the MVP checklist cleanup, not items in this file. The §15 checklist is fully checked. Anything still to build is in this file.

---

## Schedule and classes

### L1. Per-weekday location

**Phase:** Phase 2  
**Ready:** Rules written

A series can give each weekday its own location and address, the same way it already gives each weekday its own start and end. A weekday left blank keeps the series name and address together. Changing one date still overrides that date and does not rewrite the weekday.

A location change on a weekday uses the existing class-change notice for upcoming reservations on that weekday.

Shipped 2026-11-24. The series facility stays the default. Each weekday row can set its own place. The form has one facility field, showing the open date's place. Saving this date stores it on that date. Saving the series stores it on the series when the field was changed. Phase 1 used one location for every weekday. A single date could already use a different place.

If [L37](#l37-separate-google-calendar-sync) ships first, every weekday event uses the series location. After this item, the synced event uses the weekday’s location when the weekday has one.

### L2. Class configuration presets

**Phase:** Not doing  
**Ready:** Named only

Staff shortcuts for common setups (open class, private lesson, break, and similar), so a new class starts from a preset instead of an empty form. Phase 1 is a full configuration form with copy-from-existing. No preset list was written.

### L3. Meets reservation workflows

**Phase:** Not doing  
**Ready:** Named only

A meet is already a class. Leave it visible and not reservable, or turn reservable on and set a credit or dollar cost when people should sign up. That is the same path as any other class. No separate meets workflow.

### L4. Waitlist

**Phase:** Phase 4  
**Ready:** Named only

Phase 1 is a hard stop when a class is full. No one joins a waitlist. Join, notify, promote, expire, and what happens to a credit while someone is waiting were not specified.

### L45. Coaching classes on the coach’s calendar

**Phase:** Later phase  
**Ready:** Rules written

When the selected profile is on the coaching staff for a class, that day uses the same filled marker as a day they reserved. The agenda row says **Coaching**. It does not create a reservation, spend a credit, or show Cancel.

The staff for a date is the series coach list, unless that date has its own coach list. A class they also reserved still says **Reserved**, because that signup is real. One color on a day stays one marker, and it is filled if they reserved or they are coaching.

Phase 1 fills the marker only when the selected athlete has a signup. Being a coach does not.

### L46. Website class calendar

**Phase:** Phase 3 (the first Phase 3 item; moved from Phase 2 on 2026-12-17)  
**Ready:** Named only

Coaches need to build classes on the website, not only in the app. The page is a calendar in the style of Google Calendar, and staff add a class from that calendar. It reads and writes the same classes as the app. It is not a second schedule, and it does not replace the public Google Calendar. That cutover is [L39](#l39-public-calendar-and-zen-planner-retirement).

The website has no app-style permission checks. Its JWT already carries `isAdmin`. This page is limited to `isAdmin` until the app permissions are put on that token. Do not build a website permission system as part of this page. `manage_classes` on the web token can replace the `isAdmin` check later without a new calendar.

The editor layout is not specified yet. Do not invent the form. The app class sheet remains the source for what a class can store until that layout is written. The first Phase 3 session settles the layout with the user, then writes it here.

### L47. Schedule window follows the calendar

**Phase:** Phase 2  
**Ready:** Rules written

Anyone on the app calendar, member or staff, can need a class five or six months out. A schedule request cannot be longer than 92 days.

The app keeps loaded classes in memory and asks for more as the person moves.

- A fetch never leaves a month half loaded. If the range touches a month, that whole month is included before the month grid shows it.
- Ask for about 60 days of new classes, then extend both ends to the first and last day of the months that span covers. A request still cannot be longer than 92 days. Three whole months fit. A longer span is more than one request, and the grid waits until each of those months is complete.
- The loaded set is the union of those fetches. Moving near either end of what is loaded fetches the next chunk in that direction and adds it. Months already loaded stay.
- Choosing a date outside the loaded set fetches around that date: 14 days before it and about 60 days after it, then out to whole months. It does not first load every month between today and that date.
- Moving into a gap between two loaded stretches fetches those missing months and fills them in.
- A refresh uses the calendar’s selected date when that date is not today. The new load is the window around the selected date. Months that were only in memory from before the refresh are not assumed to still be there.
- Class detail, attendees and the staff reserve and walk-in sheets request their class’s one day themselves, so a class outside the loaded set still opens. That day is not added to the loaded set.
- Attendance older than the loaded window stays on class history. This does not turn the schedule into an infinite history list.

### L48. Weekday rows start on the series start day

**Phase:** Phase 2  
**Ready:** Rules written

On a new repeating class, the day rows and the weekday picker begin with the weekday of the series start date, then the rest of the week, wrapping after Saturday. A series that starts on Wednesday lists Wednesday first, not Sunday. Add weekday picks the next free day in that same order.

Phase 1 already sets the first row to the selected date’s weekday. The picker still runs Sunday through Saturday, and Add weekday takes the first free day from Sunday. The rows then sort Sunday-first, so the start day jumps down the list.

Changing the series start date does not move days already chosen. The picker order follows the new start date. Saved weekday numbers stay as they are. Sunday is still 0.

Shipped 2026-11-24. Day rows, the weekday picker, and Add weekday follow the series start day and wrap after Saturday. Changing the start date reorders that list. Weekday numbers already chosen stay as they are. Saved slots stay in Sunday-through-Saturday order.

### L49. Class description on the schedule

**Phase:** Phase 2  
**Ready:** Rules written

The agenda row on the schedule shows the class description, truncated to two lines, so a longer description is visibly cut off. The class detail screen keeps the full description. A class with no description adds no line.

This is the class description, not the class note and not the athlete’s reservation note. The row already shows the class note when one is set. Both can show. The month grid stays dots only.

Shipped 2026-11-27. The description sits under the place and above the class note. Upcoming classes uses that same row, so the description shows there too. Class detail is unchanged.

### L50. Quarter label on each class

**Phase:** Phase 2  
**Ready:** Rules written

The agenda row and the class detail screen name the quarter that class date falls in. The quarter comes from the class date and the fixed season dates: winter Dec–Feb, spring Mar–May, summer Jun–Aug, fall Sep–Nov. The label is the season and the year that season starts, such as `Fall 2026` or `Winter 2026` (Dec 2026 through Feb 2027).

A class does not get a quarter from the athlete’s package. Two classes on the same day share a label. The month grid does not add the label.

Shipped 2026-11-30. The agenda row shows the quarter under the title. Class detail shows it under the date. The schedule Upcoming list uses that same row. December and the following January are both Winter of the December year. The month grid and the credit chip are unchanged.

### L51. Dates on Upcoming classes

**Phase:** Phase 2  
**Ready:** Rules written

Upcoming classes groups this athlete’s reservations under sticky day headers. The header is the same text as the schedule’s day headers (`Tuesday, Dec 2`). Today is `Today, Tuesday, Dec 2`. Several classes on one day share that header. The card starts with the time.

The schedule list already has these headers. This task does not change them.

Shipped 2026-11-29. Upcoming classes uses that header, one per date, and it sticks while that day’s cards scroll. The card does not repeat the date.

Changed 2026-12-27. The list has its own request (`GET /mobileapp/user/class-history/upcoming`), so it shows every upcoming reservation however far out, not only the months the calendar has loaded (L47).

### L52. Credit chip for one quarter

**Phase:** Phase 2  
**Ready:** Rules written

The chip’s remaining count and reserved count are for the same quarter. Phase 1 remaining counts credits that cover today, and reserved counts every upcoming reservation, including ones in a later quarter. That is how fall can read `0 remaining · 8 reserved` while winter still has unused credits.

The quarter is the quarter of the day selected on the calendar. Moving to a day in another quarter switches the chip. Website purchases and staff grants both count. The name leads the text, and `remaining` and `reserved` stay in that order: `Winter 2026 · 7 remaining · 8 reserved · 4 expire Feb 28`. A caller can omit the name. Unlimited for that quarter is `Winter 2026 · Unlimited · N reserved`, with no through-date. With the name left off, that is `Unlimited · N reserved`.

Remaining is the unused balance of grants whose window overlaps that quarter. A grant that spans two quarters shows its balance on both chips. Reserved is upcoming reservations whose class date falls in that quarter. A winter reservation is not counted on a fall chip. The expiring line uses the same soonest-expiration rule on that same set of grants.

The schedule chip and Upcoming classes use the quarter of the selected calendar day. Class detail and the cancel preview use the quarter of that class date. The profile meter uses the quarter on screen and leaves the name off, because the heading already names it. That quarter is the current one, or the next one when [L26](#l26-progress-meter-current-and-next-quarter) is showing it. The staff credits summary passes no dates, so it stays the unscoped line.

Shipped 2026-11-27. One function, `creditChip`, takes an optional `from`/`to` and an optional name. No dates means grants that cover now and every upcoming reservation.

### L56. Notify reserved athletes starts off

**Phase:** Phase 2  
**Ready:** Rules written

The save and cancel sheets open with **Notify reserved athletes** off. Creating a class already saves without that notice and does not show the switch. Staff can still turn it on. The optional message stays, and it shows only while the switch is on.

Under the switch, including while it is off, one sentence: people reserved on a changed date get one message. Time, date, place, and cancel count. Past dates are skipped.

The switch still appears only for a save that changes the time, date, or place for the scope they pick, and for cancel. **This class only** looks at this date’s date and times and at the facility field. **Entire series** looks at the facility field, the series start and end, and the weekday rows. Choosing the other scope shows or hides the switch. The sentence does not change who is told. The switch is not stored on the series or the date. **Notify coach on reserve** is a different flag. It tells the coaches when someone reserves ([L30](#l30-notify-coaches-on-reserve)).

Shipped 2026-12-06. The save and cancel sheets open with the switch off. The sentence sits under the switch. Creating a class still saves without a notice.

### L57. Series end date on the form

**Phase:** Phase 2  
**Ready:** Rules written

A repeating class needs an end date before the app saves the series, including a new series. That date is still included. Saving one date of a series does not require an end date and does not write one. A class that does not repeat still has no end date.

The server still accepts a series with no end date. An existing open-ended series can be edited one day at a time.

Shipped 2026-12-06. A repeating create and a series save reject a blank end date. Saving one date does not. A class that does not repeat still sends no end date. The server rule is unchanged.

### L58. Capacity label

**Phase:** Phase 2  
**Ready:** Rules written

The agenda row shows how full the class is as `3 of 18`, on the right of the time. When spots taken are at least the capacity, the row says `Full`. It does not use a slash, which reads as a date.

Class detail says `Full` in that same case. Otherwise it keeps `6 of 18 spots taken`.

Shipped 2026-12-06. The agenda row and Upcoming classes use that label on the right of the time. Class detail says `Full` when the class is full.

### L60. Red date headers

**Phase:** Phase 2  
**Ready:** Rules written

Schedule day headers use the theme tint as the background and accented text for the letters. Light mode is red with white letters. Dark mode is white with black letters. Upcoming classes uses the same header.

Shipped 2026-12-06. The schedule and both Upcoming lists use that header. The hairline under it uses the same letter color.

### L64. Hidden classes stand out for staff

**Phase:** Phase 2  
**Ready:** Rules written

Staff who can see hidden classes need to tell them apart from the published schedule at a glance. Today the agenda row adds a small `Hidden from members` line, and past rows are dimmed. Dimming is already taken by past days, so hidden cannot use it.

The agenda row for a hidden class shows a `Hidden` badge with an eye-off icon beside the title, in a color that does not depend on the class color. It shows on a past row too. Class detail shows the same badge. Upcoming classes uses the same row.

The month grid changes its markers:

- A filled dot in the class color is a class this athlete has not reserved.
- A star in the class color is a class this athlete has reserved.
- An open ring in the class color is a hidden class. Only people who can see hidden classes get one.

A reserved hidden class shows the star. A day can show a dot and a ring in the same color when it has a published and a hidden class in that color. Members never see a ring, because hidden classes are not in their payload.

The wireframes say an open ring means not reserved and a filled dot means reserved (Flow A). This item replaces that.

Shipped 2026-12-17, with a change to the markers above: a star was too small to tell from a dot, so reserved stays a filled dot and not reserved stays an open ring, as before. A hidden class this athlete has not reserved shows a × in the class color, beside the ring when the color also has a published class. A reserved hidden class is a filled dot. The badge is amber (the `warning` palette keys).

---

## Reservations and poles

### L5. Update a reservation note

**Phase:** Phase 2 (built with [L6](#l6-pole-selection-at-reserve); moved from Phase 4 on 2026-12-17)  
**Ready:** Rules written

After reserving, the member can add or change the free-text note on that reservation until the class's reservation cutoff. After the cutoff it is read-only. Phase 1 accepts the note on the reserve request and does not allow a later edit. The note stays free text, with a maximum length checked in the app and on the server (500 characters unless the user picks another number). Showing the saved note, without editing it, is [L53](#l53-show-the-reservation-note).

Shipped 2026-12-26 as session 2 of L6. Class detail opens **Edit reservation**, which changes the note and the poles together. The limit is 500 characters in the app and on the server. A canceled or view-only class is read-only.

### L53. Show the reservation note

**Phase:** Phase 2  
**Ready:** Rules written

On class detail, the selected athlete’s reservation note shows as text, labeled Note from athlete, when that class is already reserved and the note is not empty. It is not an editor. The class note on that screen stays the class note. The reservation note is stored on the signup. The schedule payload includes it for this athlete only.

The attendees list shows that same note under the athlete’s name when it is not empty. Anyone who can open that list can read it. It is not editable there.

Before reserve, the optional note field stays editable, which it already is. An empty note adds no line. Editing a note after reserve stays [L5](#l5-update-a-reservation-note).

Shipped 2026-11-30. Class detail and the attendees list show the saved note. A blank note adds no line. The agenda row still shows the class note only.

### L6. Pole selection at reserve

**Phase:** Phase 2 (the last Phase 2 task; moved from Phase 4 on 2026-12-17)  
**Ready:** Rules written. A few details are asked once before planning (see the phase 2 task).

Some locations need to know which poles an athlete wants, and some do not. So the rule is per weekday, like the weekday location in [L1](#l1-per-weekday-location).

- **Class form.** Each weekday row has a **Require pole selection** switch, off by default. A one-date edit can override it for that date. A class that does not repeat has the same switch for its one date.
- **Reserve.** On a date that requires it, the member fills a pole form before the reservation is confirmed. At least one pole is required, and **Add another pole** adds more. The form says that poles are not guaranteed. The server rejects a member reserve with no pole on such a date.
- **Picker.** The pole selector from the jump hard-metrics form: a DC Vault pole from the pole catalog, or brand, length, and weight. Flex and grip are not part of it.
- **Storage.** Poles are their own field on the reservation, an ordered list copied at save time. They are not written into the note.
- **Edit.** The member can change the poles and the note ([L5](#l5-update-a-reservation-note)) until the reservation cutoff. A date that requires poles keeps at least one.
- **Show.** Class detail shows the poles under Note from athlete ([L53](#l53-show-the-reservation-note)). The attendees list shows them under the name.
- A reservation made before the switch was turned on still stands with no poles. The member can add them until the cutoff.

Not covered: ranking ([L7](#l7-multi-pole-preference-order)), a pinned pole ([L8](#l8-pinned-pole-quick-select)), series-wide updates ([L9](#l9-bulk-series-updates)), and staff editing a member's poles.

Decided 2026-12-17:

- A member may pick a DC Vault pole or enter their own. One app setting (`RESERVE_ALLOWS_CUSTOM_POLE`) turns custom poles off later.
- The form says: "Pole requests help coaches plan. We can't guarantee a specific pole will be available."
- Up to 5 poles. A brand is matched to the jump brand list; an unknown brand is saved as Other. Length is saved to 0.01 in.
- Staff reserve (on the attendees list or an athlete's Upcoming) asks for poles but can **Skip**; the server does not require them for staff. Walk-in never asks.
- A class that does not repeat keeps its switch on the series; a repeating class keeps it on each weekday row.
- The note limit stays 500 characters.

Session 1 shipped 2026-12-17: the switch (weekday, one date, a class that does not repeat), poles at reserve for members and staff, and poles on class detail and the attendees list. Session 2 shipped 2026-12-26: editing poles and the note until the cutoff ([L5](#l5-update-a-reservation-note)). A reservation that never had poles can still change only its note on a date that requires them; once it has poles, the last one stays.

### L7. Multi-pole preference order

**Phase:** Phase 4  
**Ready:** Named only

The member ranks more than one pole. [L6](#l6-pole-selection-at-reserve) already allows several poles in the order added. It does not treat that order as a ranking. No ranking rules were written.

### L8. Pinned-pole quick-select

**Phase:** Phase 4  
**Ready:** Named only

A saved pole the member can apply in one tap. Depends on [L6](#l6-pole-selection-at-reserve). No pin rules were written.

### L9. Bulk series updates

**Phase:** unassigned  
**Ready:** Named only

Staff update reservation notes or pole choices across a series in one action. Phase 1 edits one occurrence or the series fields on the class. It does not push a note or a pole onto existing reservations. The phase 1 series model was shaped so this can be added later. The bulk action itself was not specified.

### L10. Bulk / multi-class reservation

**Phase:** Later Phase  
**Ready:** Named only

A member reserves more than one session in one action (for example every Tuesday). Phase 1 reserves one session, one series and one date. No rule was written for a partial failure, a full class in the middle of the run, or how many credits are held if one date is ineligible.

### L11. Private lesson request / approve

**Phase:** Phase 3  
**Ready:** Named only

A lesson reservation waits for staff approval instead of saving immediately. Phase 1 private lessons reserve immediately after the member confirms the price. No card is charged. Who approves, what the member sees while waiting, and whether a hold is placed were not specified.

### L12. Override reservation cutoff or eligibility

**Phase:** unassigned  
**Ready:** Named only

Staff can reserve an athlete after the reservation cutoff, or reserve an athlete who fails the group or age check. Phase 1 rejects both. Staff can already cancel someone else’s reservation after the cancellation cutoff, and that cancel returns the credit. Marking someone present does not recheck eligibility. How an override is confirmed, and whether it is written to an audit log ([L40](#l40-audit-log)), were not specified.

A walk-in does not do this. A walk-in and a reservation are the same `classReservations` row. `walkIn` true means staff added that signup at check-in. It spends a credit the same way, and it can be marked present. It is allowed on the class’s calendar day and after, and it skips the reservation cutoff. It still rejects a future date, a full class, a view-only class, a canceled class, and a group or age mismatch. So a walk-in can add an eligible athlete once the class day has started. It cannot book a future date, and it cannot put an ineligible athlete on the class. Reserving another athlete, including a future date, after the cutoff, onto a full class, or when they are ineligible, is [L61](#l61-coach-reserves-for-another-athlete).

### L61. Coach reserves for another athlete

**Phase:** Phase 2  
**Ready:** Shipped

Staff with `manage_classes` add a reservation for another athlete from the attendees screen, beside Walk-in, including a future class. It is a real signup: `walkIn` is false. A past date is allowed too. It spends a credit the same way a member reserve does. A shortfall uses the walk-in add-credit step: `manage_credits` can add the credits and then reserve. Closing before either action adds nothing and reserves no one. It is not a walk-in. A walk-in is still check-in on the class day or later, and it still skips the reservation cutoff.

The reservation cutoff, a full class, and group or age eligibility do not reject this signup. A hidden class is allowed. A canceled class, a view-only class, someone already on that date, and a profile with no linked athlete are rejected. A dollar class confirms the price and is not charged.

This is not [L12](#l12-override-reservation-cutoff-or-eligibility). L12 stays unassigned. There is no separate override step and no audit log.

### L65. Staff cancel from an athlete's Upcoming classes

**Phase:** Phase 2  
**Ready:** Rules written

The team tab's Upcoming classes for one athlete is read-only. When the viewer may cancel that athlete's reservation (`manage_classes`, the same rule as staff cancel on the attendees row), each reserved row has a Cancel button. It uses the same confirm and the same request as staff cancel on the attendees row: the credit returns, the cutoff does not block it, and the athlete gets the [L31](#l31-reservation-canceled-by-staff) message.

After a cancel the list reloads and the row is gone, the same as the member's own Upcoming classes. To undo a mistake, use **Add Reservation** on the class's attendees ([L61](#l61-coach-reserves-for-another-athlete)).

A viewer without that permission sees the screen as it is now. The member's own Upcoming classes on the schedule tab is not this item.

**Shipped 2026-12-17.** A canceled class has no button. The confirm's credit line uses the class's listed credit cost, the same as the attendees row.

**Changed 2026-12-27.** Both Upcoming screens use one list with the schedule's rows. The canceled row used to stay, marked `Canceled by staff`, with Reserve.

---

## Check-in

### L13. Late arrival distinction

**Phase:** Later Phase  
**Ready:** Named only

Phase 1 check-in is present or not. A reserved athlete who is not checked in is a no-show, and the credit was already taken at reserve. No separate late state was specified.

### L14. Athlete self-check-in

**Phase:** Later phase  
**Ready:** Named only

The athlete marks themselves present. Phase 1 check-in is staff only, on the attendees screen, with `manage_attendance`.

### L15. Kiosk / tablet mode

**Phase:** Not doing  
**Ready:** Named only

A front-desk device for check-in. No device, login, or roster rules were written.

### L16. Overdraft credits

**Phase:** Later phase  
**Ready:** Not decided

Parked on purpose. If this is chosen: a walk-in (or a similar case) can go negative, and the next package purchase pays that debt back. Do not design a debt ledger until this is explicitly chosen. Phase 1 refuses a walk-in with no credits unless staff with `manage_credits` add a credit first, then check the person in.

Open question in the PRD (§16 #5).

---

## Credits, packages, and money

### L17. In-app registration

**Phase:** Phase 3  
**Ready:** Rules written, large

Members buy packages in the app. Entry points, when this exists: Schedule tab, athlete profile, and the out-of-credits prompt. Parity with the website means packages, waivers, registration fields, discounts, and PayPal.

Phase 1 registration stays on the website. The app can point a member with no credits at the website. Discount behavior in the app must match the website, including automatic discounts if [L23](#l23-automatic-discounts) exists by then.

### L18. Real payment at reserve

**Phase:** Phase 3  
**Ready:** Rules written at the product level

Dollar-cost classes charge a card when the member reserves. Phase 1 shows the price, saves the reservation with `paymentStatus: external`, and does not call PayPal. Staff invoice outside the app and can cancel the reservation with `manage_classes`.

Which processor, what a failed charge does to the spot, and refunds ([L25](#l25-refund-and-chargeback-automation)) were not specified beyond “real card charging.”

### L19. Lesson-credit packs

**Phase:** Later phase  
**Ready:** Rules written

The website sells lesson packs. A lesson reservation spends a lesson credit instead of only the pay-at-reserve price.

Schema shape, from [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md) §9: add `creditPool` (string, default `group`) on `classPackages`, `creditGrants`, and the class. Deduction filters on pool. Phase 1 did not add that column. Group credits are not spent on a lesson.

### L20. Weekly-allotment packages

**Phase:** Phase 5  
**Ready:** Rules written

Alongside “N classes for the period,” offer packages that grant **N classes per week** for the period (for example 3 per week). Unused classes do not roll. If the athlete uses 1 of 3, the leftover 2 vanish at the end of that week.

Schema shape, from [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md) §11: `allotment` on `classPackages` (`total` by default, or `weekly`) plus a weekly class count. Each week is its own `creditGrant` whose `expiresAt` is the end of that week. Deduction stays “soonest `expiresAt` first,” so a weekly grant is used before a quarter grant that ends later. No second balance engine.

Phase 1 packages are a total count for a period, including unlimited (null count). The period those weeks sit inside follows the season dates, which [L21](#l21-configurable-quarter-dates) would make editable.

### L21. Configurable quarter dates

**Phase:** Phase 5  
**Ready:** Rules written

An admin sets each season’s start and end. Credit expiration and the active-member quarter check use that same configuration.

Phase 1 seasons are fixed: Dec–Feb, Mar–May, Jun–Aug, Sep–Nov, using `getCurrentQuarter` in `server/lib/helpers.js`. Do not add a second clock. [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md) §11.

### L22. Auto-renewing memberships

**Phase:** Phase 4  
**Ready:** Rules written

An admin sets up one or more membership products and their cadence (quarterly, yearly, or another interval they configure). The customer signs up and can cancel at any time. Staff can change or end a membership. A new interval is an admin setting, not an engineering project.

Schema shape, from [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md) §11: a `membershipPlans` catalog (cadence, price, grant template) and a `memberships` row per athlete (`active` / `canceled`, period bounds). Each period inserts a `creditGrant` with a new `source` string. `source` is already a string so a renewal does not need an `ALTER`. Cancel stops future grants and leaves old ones. The renewal job is a new writer on the existing grants.

### L23. Automatic discounts

**Phase:** Later Phase  
**Ready:** Rules written, one open question

Discounts that apply from rules, without a coach issuing a code. Early bird and military are the examples. They cover class packages and paid events. The early-bird window is a duration staff set, not a hardcoded date.

Manual codes can remain until they are no longer needed. Phase 1 is the existing website discount system. Coaches hand out codes. There is no in-app discount screen.

Still open (PRD §16 #6): how military and other non-time-based discounts are verified, and whether automatic discounts stack with manual codes.

### L24. Discount management in the app

**Phase:** Later phase  
**Ready:** Named only

Staff manage the existing manual discount codes in the app. Phase 1 has no `manage_discounts` permission and no in-app discount UI. When [L17](#l17-in-app-registration) ships, checkout must validate codes the way the website does. This item is the admin UI for those codes, separate from automatic rules ([L23](#l23-automatic-discounts)).

### L25. Refund and chargeback automation

**Phase:** Later phase  
**Ready:** Named only

Phase 1 refunds are manual. The coach handles the money and an admin adjusts credits with `manage_credits`. Ending active-member status after a refund is also manual. No automatic reversal of a PayPal refund or chargeback was specified.

### L26. Progress meter, current and next quarter

**Phase:** Phase 2  
**Ready:** Rules written

The profile progress block can show the current quarter or the next quarter. Small arrows sit on the left and right of the quarter label. The right arrow shows the next quarter. The left arrow returns to the current quarter. The arrow that has nowhere to go is disabled. A horizontal swipe moves between those same two quarters. No earlier quarter and no quarter past the next one.

The block opens on the current quarter. If no grant covers the current quarter and a grant covers the next quarter, it opens on the next quarter. Website purchases and staff grants both count. Running out of credits does not by itself switch quarters. If neither quarter has a grant, it stays on the current quarter and keeps today’s empty state.

The meter, attended count, remaining, reserved, and the expire line all follow the quarter on screen. Tapping the block still opens class history. Unlimited and “No classes this quarter” stay as they are in phase 1 for whichever quarter is showing. The arc color is [L59](#l59-progress-meter-color).

Shipped 2026-11-30. One progress response carries both quarters. A grant covers a quarter when its window overlaps that quarter, including a used-up grant, a removal, and a grant that ended earlier in the quarter. The app switches with the chevrons or a horizontal swipe. Class history’s quarter filter is unchanged.

### L59. Progress meter color

**Phase:** Phase 2  
**Ready:** Rules written

The profile semicircle is remaining credits over purchased for the quarter on screen. Full means credits are left. Empty means they are used up. The arc is one solid color.

Green when the quarter is unlimited, or at least two thirds of the purchased credits remain. Yellow when at least one third remain and fewer than two thirds. Red when fewer than one third remain, including none left. Yellow and red are the meter colors, not the warning, gold, or destructive colors. An 8-credit quarter is green at 6–8 left, yellow at 3–5, and red at 0–2. The empty arc stays hidden. No gradient.

Shipped 2026-12-06. The arc uses the theme green, yellow, and red. Unlimited stays green.

### L54. Package name on the admin purchases table

**Phase:** Phase 2  
**Ready:** Rules written

The website admin panel’s Registered Athletes table shows the membership column as `pkg:9` after catalog checkout. That stored value stays `pkg:<id>`. Checkout and the credit grant parse that exact shape. This item does not write a different membership string.

The table looks up that package and shows its name and how many credits the purchase gave. The count is the grant created for that purchase, so a later edit to the package does not change an old row. Unlimited stays the word Unlimited. A row that is not `pkg:<id>`, including the older `8classes` values, keeps the stored text.

Shipped 2026-12-01. The admin membership cell shows the current package name and that purchase’s grant count (`Open 8 · 8`, or `Open 8 · Unlimited`). A missing package or a purchase with no grant keeps the stored text. Checkout still writes `pkg:<id>`.

### L62. Groups from registration

**Phase:** Phase 2  
**Ready:** Shipped

A catalog purchase adds training groups by its package group: Fly Kids adds Fly Kids and Open / All Ages, and every other group adds Open / All Ages. The mapping is hard-coded in `server/lib/purchaseTrainingGroups.js`. Those groups are added to the athlete’s profile when a profile is already linked, when a profile is created or linked to that athlete, and when a profile is auto-linked to the matching athlete. Creating a profile also saves Open / All Ages. A profile that still has no groups counts as Open / All Ages for eligibility, and that fallback is not saved. Groups already on the profile stay. A member only receives purchase groups from an athlete on their own account.

Shipped 2026-12-13. Packages have no training group setting. Purchases from the old hard-coded registration form add no groups.

### L63. Active status from credit grants

**Phase:** Phase 2  
**Ready:** Shipped

An athlete is active for the current quarter when a credit grant covers that quarter, or `alwaysActiveOverride` is set. A staff grant counts the same as a website purchase, so someone given credits without buying them is active.

A grant counts when its source is not `staff_remove`, its quantity is null (unlimited) or above 0, and its window overlaps the current quarter (§4 of [CREDIT_INVENTORY.md](./CREDIT_INVENTORY.md)). A grant ended early still counts if its window still overlaps the quarter. Using up every credit does not make the athlete inactive. The quarter is `getCurrentQuarter`'s clock, the same as credit windows.

Today's rule reads `purchases` only. An athlete is active when their latest purchase row has `quarter` equal to the current season name, and the purchase was created this calendar year (in winter, this year or last year). There is no buffer before or after the quarter: on March 1 a winter purchase stops counting. A purchase for next quarter does not count until that quarter starts. Because only the season name and the year are checked, last January's winter purchase also counts this December. The same rule is written twice: `isAthleteProfileActive` in `server/utils/rankingUtils.js`, and the list filter in `athletesController.js`.

**Check first.** Whether every purchase row that should count also has a grant. Purchases from before the credit inventory, or from the old hard-coded registration form, may have none. If some do not, keep the purchase rule as a second way to be active, and say which rows need it.

Shipped 2026-12-17. The check found purchases with no grant (on the local database, 3 of the 5 athletes active by purchase, one of them a current winter purchase from the old form). The purchase rule stays as a second path with the year fixed: a purchase counts when its season, resolved from its `createdAt` with the §4 window resolver, is the current quarter, so last January's winter purchase no longer counts in December and a purchase bought ahead counts once its quarter starts. Any matching purchase counts, not only the latest. That path is kept separate in `server/lib/activeStatus.js` so it can be removed once every active purchase has a grant. Both old copies of the rule now call that module, and the rankings list loads grants and purchases for the quarter in one query each.

### L27. History export

**Phase:** Later phase  
**Ready:** Named only

Export the in-app class history as PDF or CSV. Phase 1 history is the on-screen list (purchases, staff adjustments, attended, missed, unused credits expired), filtered by current quarter, earlier quarters, or custom dates. Columns and filters for the file were not specified.

### L55. One screen for an athlete’s classes and credits

**Phase:** Phase 3  
**Ready:** Named only

Three team-tab screens show one athlete’s classes. Upcoming is their reservations from today forward. Class history is the past visits, plus purchases, staff adjustments, and expired credits. Adjust credits lists the packages they have now and is where staff add, remove, or expire credits. History already records those credit changes as lines.

Decide whether upcoming and history become one list with a time window, and whether the packages list stays on Adjust credits or sits with that history. The adjust form may stay its own screen. Do not treat any of that as decided here.

The member’s own Upcoming classes stays on the schedule tab. That screen can cancel, and it is not this item.

---

## Notifications and messaging

Phase 1 already posts class cancel, time, and location changes, and credit add, remove, and end, in that athlete’s private Notifications conversation. The athlete can read it and cannot reply. Message all is a separate group for one class date, and the people on the class can reply. Since L30, `notifyCoachOnReserve` tells each coach on that date in the coach's own Notifications conversation.

L29–L31 were pulled out of the phase 1 notification work. The lesson reserve already exists and does not send. The staff cancel sends since L31 shipped, and the coach flag since L30. L28 is a different path: Ask for help opens a normal conversation with DC Vault, instead of replying in Notifications.

### L28. Ask for help

**Phase:** Phase 2  
**Ready:** Rules written

Changed 2026-12-17: the client does not want members messaging coaches. Questions go to him. The earlier rule (a member picks a coach on the class) is dropped.

**Ask for help** is on class detail and in the More menu, Account section. It opens a normal direct conversation with the DC Vault admin profile (`athleteProfileId` 2, hard-coded as `HELP_ATHLETE_PROFILE_ID` in the app). The member does not need `manage_conversations`. The Notifications thread stays read-only. Replying inside Notifications is not the path.

- When the member already has a direct conversation with that profile, the button opens it.
- Otherwise it opens the new-conversation screen addressed to DC Vault, with a line of help text that is not sent: `Hi Sam, what can we help you with? Send your question here and we'll get back to you.` From a class it names the class: `Hi Sam, what can we help you with for Open Vault on Tuesday, Aug 25? …`
- From a class, the message box also starts with `About Open Vault on Tuesday, Aug 25, 4:00 PM – 6:00 PM: `, in a new or existing conversation, so the admin sees which class the question is about. The member can edit it.
- The message box has focus when the screen opens, with the cursor after any prefilled text.
- The More menu header has the messages button, like the other tabs.
- Nothing is created until the member sends, so the admin's inbox only gets threads with a question. A normal new conversation (the profile Message button) shows no help text.
- The button is hidden when the selected profile is the admin profile.

Shipped 2026-12-17. App only. No server change.

### L29. Lesson reserved notice

**Phase:** Later phase  
**Ready:** Rules written

One message in the athlete’s Notifications conversation when a lesson is reserved.

### L30. Notify coaches on reserve

**Phase:** Phase 2  
**Ready:** Rules written

When `notifyCoachOnReserve` is on, tell the coaches listed on that class that someone reserved. The flag is already stored. An empty coach list sends nothing.

Shipped 2026-12-17. Each coach on that date gets one message in their own Notifications conversation: `QA Athlete reserved Open Vault on Aug 25 at 4:00 PM.` then View class. It is sent as the reserved athlete. A member reserve and a staff reserve for another athlete both send. The athlete who was reserved, and a coach who made the reserve, are not told about it. Cancel sends nothing to coaches.

### L31. Reservation canceled by staff

**Phase:** Phase 2  
**Ready:** Rules written

One message in that athlete’s Notifications conversation when staff cancel their reservation. Phase 1 already deletes the signup and returns the credit, including after the cancellation cutoff.

Shipped 2026-12-16. The message is `Your reservation for Open Vault on Aug 25 at 4:00 PM was canceled. 1 class was returned.` The credit sentence is left out when no held credit came back, and the message ends with View class. There is no note and no switch. A member cancel, and a staff member canceling a profile on their own account, send nothing.

### L32. Class reminders

**Phase:** Phase 3  
**Ready:** Named only

A reminder before class start. The example in the PRD is a push about 24 hours before. Lead time, which events send one, and what the member can turn off were not specified. See [L36](#l36-opt-out-of-class-messages).

### L33. Expiring package alerts

**Phase:** Phase 4  
**Ready:** Rules written

Notify the member with a push when a package is about to expire. Default is about 2 weeks before expiration. Timing should be configurable later.

### L34. Email and SMS

**Phase:** Phase 5  
**Ready:** Named only

The same notices can also go out by email and SMS. Phase 1 left comments in the messaging path and did not send either channel. Which notices use which channel, and how an address or phone number is chosen, were not specified.

### L35. Message retention

**Phase:** Phase 5  
**Ready:** Rules written

Delete old messages on a schedule. The phase 1 store was left so this does not need a rewrite. Nothing is deleted automatically yet.

- All class conversations (Message all, class-change threads, and any other class-scoped thread): delete after about 2 weeks.
- All other message types, including Notifications: delete after 6 months.

### L36. Opt-out of class messages

**Phase:** Later phase  
**Ready:** Named only

A member can opt out of class messages separately from general communications. No switch, default, or effect on staff “Message all” was specified.

---

## Calendars and cutover

### L37. Separate Google Calendar sync

**Phase:** Phase 3  
**Ready:** Rules written

One-way push from the class system to a **separate** Google Calendar. The public website calendar is never written. Moved out of the first build on 2026-11-21 (old task 5.1). Not built.

- The push runs when a class is created, edited, canceled, restored, or deleted. There is no scheduled job.
- A repeating class is one Google event per weekday and time. That event has no end date unless the class has one. A one-off class is a single event. Dates nobody edited are not stored as their own events.
- A moved, canceled, or otherwise edited date is its own event. A moved session stays that one event and changes day. Each Google event id is stored in a sync table.
- A canceled class stays on the sync calendar, with the title prefixed `Canceled:` . A deleted class is removed.
- Each event shows the title, date, start and end time, location, and training groups. Until [L1](#l1-per-weekday-location) ships, every weekday event uses the series location. After that, the event uses the weekday’s location when the weekday has one.
- Hidden classes are not copied. Only classes marked visible are synced.
- The calendar id and a service-account key path come from the environment (`GOOGLE_CLASS_SYNC_CALENDAR_ID`, `GOOGLE_CLASS_SYNC_CREDENTIALS`). If either is missing, the push is skipped and the class save still succeeds.
- Confirm the IANA timezone (gym local time) when this is built. That confirmation is still open.

Phase 1 staff keep maintaining the public Google Calendar by hand for non-beta members.

### L38. Personal calendar subscription

**Phase:** Later phase  
**Ready:** Rules written at the product level

A member can subscribe or resync a personal Apple or Google calendar with their reservations. Un-reserving removes the event from that calendar. Which account, how the feed is authorized, and what a series looks like on the phone were not specified past that.

### L39. Public calendar and Zen Planner retirement

**Phase:** Phase 5  
**Ready:** Rules written, communication still open

Full release. Zen Planner is retired for reservations. All members use in-app reservations, not only people with `reserve_classes`. The public website calendar is a candidate to read from this system instead of the hand-maintained Google Calendar.

Still open (PRD §16 #3 and #4): success metrics before that cutover, and the member message when Zen Planner is turned off.

[L37](#l37-separate-google-calendar-sync) is the separate test calendar. It is not this cutover.

---

## Staff tools

### L40. Audit log

**Phase:** Later Phase  
**Ready:** Named only

A record of staff credit and reservation actions. Phase 1 keeps history by inserting a new credit grant, and by deleting a signup when staff cancel it. There is no separate audit log. Which actions, who can read them, and how long they are kept were not specified.

### L41. Note or reason on staff actions

**Phase:** Later Phase  
**Ready:** Named only

Staff can attach an optional note to a credit add, remove, end, or a reservation cancel. Phase 1 has no reason field on those actions. Class-change notices already have an optional note, and that note is phase 1.

### L42. Attendance-based restrictions

**Phase:** Later Phase  
**Ready:** Named only

Named on the old Phase 2+ list. No rule was written.

### L43. Dynamic pricing

**Phase:** Not doing  
**Ready:** Named only

The old list named this and never defined it. It would have meant a price that changes with demand, how soon the class is, or who is booking. Phase 1 dollar price stays a fixed amount on the class.

### L44. Analytics

**Phase:** Later phase  
**Ready:** Named only

Named on the old Phase 2+ list. No reports, metrics, or audience were written. Success metrics for the Zen Planner cutover are the open question on [L39](#l39-public-calendar-and-zen-planner-retirement), not this item.

---

## Decisions that are not features

These stay open in PRD §16. They are listed here so a phase split does not drop them.

| Topic | What is still open | Related item |
| --- | --- | --- |
| Roster privacy | Members can see names and photos for now. Tighten to coaches only if gym culture changes. | — |
| Training group fallback | An athlete with no groups counts as Open / All Ages, and nothing is saved. Still open: derive a saved group from a purchase, or require an admin to set one. | [L62](#l62-groups-from-registration) |
| Walk-in overdraft | Do not build a debt ledger until this is chosen. | [L16](#l16-overdraft-credits) |
| Automatic discount eligibility | How non-time-based discounts are verified, and whether they stack with manual codes. | [L23](#l23-automatic-discounts) |
| Calendar timezone | Confirm the IANA zone when the sync is built. | [L37](#l37-separate-google-calendar-sync) |
| Launch communication | What members are told when Zen Planner is turned off. | [L39](#l39-public-calendar-and-zen-planner-retirement) |
| Success metrics | What to measure before full release. | [L39](#l39-public-calendar-and-zen-planner-retirement) |
