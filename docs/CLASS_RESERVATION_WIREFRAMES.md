# Class Reservation — MVP Wireframes

**Companion to:** [CLASS_RESERVATION_SYSTEM.md](./CLASS_RESERVATION_SYSTEM.md)  
**Audience:** Client design review (walkthrough)  
**Status:** Proposed UI for MVP / dark launch — not pixel-final  
**Last updated:** 2026-12-26  
**Aligned with PRD:** v1.3

This document is the screen-by-screen version of the PRD. It is meant to be walked through live: start at Flow A and follow the numbered taps. Engineering detail and data models live in the PRD. Later-phase requirements live in [CLASS_RESERVATION_LATER_PHASES.md](./CLASS_RESERVATION_LATER_PHASES.md) and are only mentioned here when they affect what someone sees on a phone. If this file and the PRD disagree about the dark launch, the **PRD is the source of truth**.

---

## How to use this in a client meeting

1. Start with **Who sees what** so it is clear this is a permission-gated dark launch, not an overnight cutover.
2. Walk **member flows first** (A–E). That is what most people will actually use.
3. Then walk **coach flows** (F–H) and **admin flows** (I–L). Those screens are hidden unless the person has the matching permission. Package catalog editing (Flow L) does not need to be in the first walkthrough.
4. End with **Not in MVP** so waitlists, in-app payment, pole pickers, subscriptions, and automatic discounts do not derail the review.

Wireframes follow the existing DC Vault app: Schedule tab header (messages / logo / more), expandable month + agenda list, red accent (`#bf2026`), and the same bottom tabs (Roster, Schedule, Profile, Convert, Journal). New screens reuse those patterns rather than introducing a separate admin app.

---



## Who sees what

Beta is per-user, using the existing permissions system. Non-beta members keep today’s Google Calendar Schedule tab and keep using Zen Planner.


| Permission            | Typical role               | What it unlocks                                                              |
| --------------------- | -------------------------- | ---------------------------------------------------------------------------- |
| `reserve_classes`     | Everyone (Base role)       | New Schedule tab, reserve / cancel, credits on profile                       |
| `view_class_roster`   | Members + coaches (MVP)    | Names and photos on the attendees screen                                     |
| `manage_attendance`   | Coaches                    | Check-in and walk-ins                                                        |
| `manage_classes`      | Coaches (optional) / admin | Create / edit / cancel / delete classes, cancel for someone else, edit the class-package catalog |
| `manage_credits`      | Admin (coaches optional)   | Add / remove credits on an athlete (each adjustment is its own history line) |
| `edit_training_group` | Admin (coaches optional)   | Training group field on **Edit Profile**                                     |


**Talking point:** Coaches do not automatically get every staff control. Check-in can be granted without class editing; credit adjustments can stay admin-only.

```
No reserve_classes          Has reserve_classes
┌─────────────────┐         ┌─────────────────┐
│ Today's Schedule│         │ New Schedule    │
│ (Google Cal)    │         │ + reserve/cancel│
│ Zen Planner     │         │ + credits       │
│ still used      │         │ Zen Planner     │
│                 │         │ unused for them │
└─────────────────┘         └─────────────────┘
```

---



## Screen map

```
MEMBER                          COACH                         ADMIN
Schedule tab ─────────┐         same Schedule +               same as coach +
  ├ Class detail      │           Create Class                Adjust Credits
  │   ├ Reserve       │           Check in → attendees       Classes menu: packages,
  │   └ Cancel        │           Message class                 training groups
  │                   │                                       Edit Profile
  └ Upcoming list     │           Cancel for member             (training group)
Athlete profile ──────┘           Cancel / delete class
  ├ Progress / credits
  └ History
```

---



## Visual language (used on every class row)


| Marker                    | Meaning                                                 |
| ------------------------- | ------------------------------------------------------- |
| Colored left bar          | Class / group color (Open, Adult, Elite, Private, etc.) |
| `3 of 18`, or `Full`      | Spots taken, or no spots left                           |
| **Reserved**              | Selected athlete already has a spot                     |
| **Full**                  | Hard stop — no waitlist in MVP                          |
| **Not eligible** + reason | Visible, but Reserve is blocked                         |
| **View only**             | Meets, breaks, facility closed — not reservable         |
| **Canceled**              | Class still on the calendar; not reservable             |
| Check / miss on past rows | Selected athlete was checked in, or reserved and missed |


### Month-grid markers (not class-type color)

Class-type color stays on the **list rows**. The month grid uses a **different** signal so reserved days are obvious:

| Marker | Meaning                                              |
| ------ | ---------------------------------------------------- |
| Filled dot in the class color | This athlete has a reservation for that class color |
| Open ring in the class color | That class is on the day, and this athlete has not reserved |
| × in the class color | A hidden class in that color that this athlete has not reserved. Staff only (L64) |
| (none) | No classes                                           |

A day can show one marker per class color. Two classes that share a color share a marker, and a reservation fills it. A class with no color uses the app tint. The row’s left bar uses the same color.

---



# Part 1 — Member screens

These are the screens a beta athlete (or a parent switching into that athlete) uses every week.

---



## Flow A — Open Schedule and reserve a class

**Who:** user with `reserve_classes`  
**Goal:** see this week, tap Reserve once, spend one credit.

### A1. Schedule tab (new)

Replaces the current Google Calendar view **only** for beta users. Same tab, same header, same expandable month.

There is **no Upcoming / Past toggle**. The agenda is one scrolling list. Past rows are dimmed. Whole months load around today, and more load as the person moves. A month’s classes show up together. Older attendance is Class history, opened by tapping the progress block on the profile. A website calendar for coaches is later (L46).

Day headers use the theme tint as the background and accented text for the letters. Light mode is red with white letters. Dark mode is white with black letters. Upcoming classes uses the same header.

```
┌─────────────────────────────────────┐
│ 9:41                           ▂▅▇  │
├─────────────────────────────────────┤
│  💬         SCHEDULE            ☰   │
├─────────────────────────────────────┤
│  Emma · Open / All Ages      [▾]    │
│  Summer 2026 · 8 remaining · 3      │
│  reserved · 4 expire Sep 30         │
│                                     │
│            August 2026              │
│     S  M  T  W  T  F  S             │
│                    1  2             │
│     3  4  5  6  7  8  9             │
│    10 11 12 13 14 15 16             │
│    17 ○18 19 20 21 22 23            │
│    24 ●25 ○26 27 28 29 30           │
│           ▔                         │
│                                     │
│  TUESDAY, AUG 25                    │
│  ┌─ Open ───────────────────────┐   │
│  │ 4:00–6:00 PM        6 of 18  │   │
│  │ Open Vault                   │   │
│  │ Summer 2026                  │   │
│  │ DC Vault                     │   │
│  │ Open gym. Work the step and  │   │
│  │ plant…                       │   │
│  │ Bring a 14' pole for step 5  │   │
│  │              [ Reserve ]     │   │
│  └──────────────────────────────┘   │
│  ┌─ Elite ──────────────────────┐   │
│  │ 6:30–8:00 PM         2 of 8  │   │
│  │ Elite Development            │   │
│  │ Summer 2026                  │   │
│  │ Not eligible · Open group    │   │
│  └──────────────────────────────┘   │
│  ┌─ Meet (view only) ───────────┐   │
│  │ Sat 9:00 AM                  │   │
│  │ Summer Championship          │   │
│  │ View only                    │   │
│  └──────────────────────────────┘   │
│                                     │
│  👥      📅      ⬤      ↻      ✏    │
└─────────────────────────────────────┘
```

**What to point out**

- **Athlete chip** at the top is the currently selected AthleteProfile. Parents with two kids switch here (or via More → Switch Profile). Everything on this tab is for that athlete only.
- **Credits** always show (not only when low) and update as soon as you reserve or cancel. On reserve, the remaining and reserved numbers **animate** (count change / brief emphasis) so the spend is obvious:
  - The quarter name leads the line. Counts are for the quarter of the selected day. Moving to a day in another quarter switches the chip.
  - **Remaining** = unused credits of grants that overlap that quarter.
  - **Reserved** = upcoming spots in that quarter.
  - **Expiring** = how many of those remaining credits expire on the soonest date (`4 expire Sep 30`), not just the date.
- Month markers use the class color, one per color. An open ring means the class is that day and Emma has not reserved. A filled dot means she has a reservation in that color. Staff also get a × for a hidden class they have not reserved, beside the ring when the same color has a published class too. A reserved hidden class is a filled dot. Members never see a ×. The row’s left bar uses the same color.
- The class description shows under the place, two lines, and a longer description is cut off. No description adds no line. The class note stays under the description when one is set.
- Each class names the quarter of its date, under the title. Two classes on the same day share that name, such as `Summer 2026`. The month grid does not show it.
- Past classes stay in the same list, dimmed — no toggle.
- Ineligible classes stay on the list with a reason. We do not hide them.
- Meets and breaks show up so the week looks complete, but they are not reservable.
- **Reserve is one tap on the row.** No confirm sheet. The class flips to Reserved and the credit chip animates. Opening class detail is optional. Accidental reserves are undone with Cancel (that step still confirms).
- Tapping the row (not the button) still opens class detail.



### A2. Class detail (member)

```
┌─────────────────────────────────────┐
│ 9:41                           ▂▅▇  │
├─────────────────────────────────────┤
│  ←              Open Vault          │
├─────────────────────────────────────┤
│                                     │
│  Open Vault                         │
│  Tuesday, Aug 25                    │
│  Summer 2026                        │
│  4:00 PM – 6:00 PM                  │
│  DC Vault                           │
│                                     │
│  6 of 18 spots taken  View attendees│
│  ████████░░░░░░░░░░░░               │
│                                     │
│  Open / All Ages                    │
│  Cancel up to 24 hours before       │
│  start to keep your credit          │
│                                     │
│  Bring a 14' pole for step 5        │
│                                     │
│  Note (optional)                    │
│  ┌─────────────────────────────┐    │
│  │ 14'7" 180                   │    │
│  └─────────────────────────────┘    │
│                                     │
│  Summer 2026 · 8 remaining · 3      │
│  reserved · 4 expire Sep 30         │
│                                     │
│  ┌─────────────────────────────┐    │
│  │         RESERVE             │    │
│  └─────────────────────────────┘    │
│                                     │
└─────────────────────────────────────┘
```

Before reserve, the optional note field stays editable. After reserve, that editor is gone and **Edit note** opens it in a sheet until the reservation cutoff (see **Edit reservation** in A3). When this athlete’s note is not empty, it shows as text under **Note from athlete**. The class note above it stays the class note. An empty note adds no line.

**Ask for help** (L28): a small tertiary button at the end of the class info, after the note. It opens the member's conversation with DC Vault, or a new one whose screen says `Hi Sam, what can we help you with for Open Vault on Tuesday, Aug 25? Send your question here and we'll get back to you.` That line is not sent. The message box starts with `About Open Vault on Tuesday, Aug 25, 4:00 PM – 6:00 PM: `, also in an existing conversation, so DC Vault sees the class. The box has focus with the cursor at the end, ready to type. The More menu has the same item in Account, without the class, and its header has the messages button like the other tabs. Hidden when the selected profile is the DC Vault admin profile.

**Attendees:** class detail has a small tertiary **View attendees** button beside the spots count when the user has `view_class_roster` (planned default for members in MVP — confirmed OK for now). It opens the attendees screen: reserved people, then walk-ins, with names, photos, training-group labels, and a reservation note when one is set. A missing photo shows initials. Nobody signed up says **No one is on this class yet.** Tapping a name opens their existing athlete profile, with the Athletes roster underneath when it is not already there, and with the same privacy rules as today. Without `view_class_roster` or `manage_attendance`, the member only sees the count (“6 of 18”) and no View attendees button. The schedule row’s **Check in** button opens this same screen (Flow F). When Reserve or Cancel cannot be used, the button stays at the bottom of class detail, disabled, with the reason underneath. Each attendees row has a ⋯ menu for `manage_classes` (Flow G4).

### A3. One tap — reserved

Tapping **Reserve** on the schedule row (or on detail) **commits immediately**. There is no confirm sheet. The row flips to Reserved, the athlete appears on the roster, and the header chip animates the credit spend:

```
Before tap                                      After tap
Summer 2026 · 8 remaining · 3 reserved       Summer 2026 · 7 remaining · 4 reserved
        ↘  numbers tick / pulse  ↙
```

```
│  Emma · Open / All Ages      [▾]    │
│  Summer 2026 · 8 remaining · 3      │  ← tick down / up
│  reserved                           │
```

Cancel cutoff still lives on class detail (“Cancel up to 24 hours before start”) so it is readable before they tap; it does not appear as a blocking confirm.

**Pole step (L6).** On a date that requires pole selection, Reserve first opens **Choose your poles**. The member picks a DC Vault pole, or turns the switch off and enters brand, length, and weight. At least one pole is needed; **Add another pole** adds a row (up to 5), and each row has Remove when there is more than one. On a priced class the button is **Continue** and the same modal then shows the price confirm (D2); otherwise it is **Reserve**. Back closes it and reserves nothing.

```
│        Choose your poles            │
│            All Ages                 │
│  Pole requests help coaches plan.   │
│  We can't guarantee a specific pole │
│  will be available.                 │
│  Pole 1                             │
│  DC Vault Pole               [ON]   │
│  Pole              [10' 8" 90 KIDS] │
│        + Add another pole           │
│  [ Back ]                           │
│  [ Reserve ]                        │
```

Class detail then shows **Poles** under Note from athlete, one line per pole (`10' 8" 90 KIDS`). Staff + Reserve (F2) and Reserve on an athlete's Upcoming list show the same step with **Skip**. Walk-in does not ask.

**Edit reservation (L5).** Until the reservation cutoff, class detail shows **Edit note and poles** under the note and poles, or **Edit note** when the date does not ask for poles and none are saved. It opens a sheet with the saved values. **Save** replaces both, and **Back** changes nothing. After the cutoff the button is gone and the note and poles are read-only.

```
│         Edit reservation            │
│            All Ages                 │
│  Pole requests help coaches plan.   │
│  We can't guarantee a specific pole │
│  will be available.                 │
│  Note (optional)                    │
│  [ Working on short approach     ]  │
│  Pole 1                             │
│  DC Vault Pole               [ON]   │
│  Pole              [10' 8" 90 KIDS] │
│        + Add another pole           │
│  [ Back ]                           │
│  [ Save ]                           │
```

On a date that requires poles, the last saved pole has no Remove. A reservation with no poles yet starts with **Add a pole** and can save the note alone. Without poles to show, the sheet has only the note.

### A4. Same class, now reserved

```
│  ┌─ Open ───────────────────────┐   │
│  │ 4:00–6:00 PM           7/18  │   │
│  │ Open Vault                   │   │
│  │ Summer 2026                  │   │
│  │ DC Vault          Reserved   │   │
│  │              [ Cancel ]      │   │
│  └──────────────────────────────┘   │
```

Primary action on the row and on detail flips from Reserve to Cancel. The month marker for that class color becomes a filled dot.

---



## Flow B — Cancel a reservation

**Who:** member with an upcoming reservation, before the cancellation cutoff. Cancel **does** use a confirm sheet (unlike Reserve).

### B1. Cancel sheet

```
┌─────────────────────────────────────┐
│                                     │
│  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  │
│  ┌─────────────────────────────┐    │
│  │ Cancel this class?          │    │
│  │                             │    │
│  │ Open Vault                  │    │
│  │ Tue Aug 25 · 4:00–6:00 PM   │    │
│  │                             │    │
│  │ Canceling now returns       │    │
│  │ 1 credit.                   │    │
│  │ 7 remaining → 8 remaining   │    │
│  │ 4 reserved → 3 reserved     │    │
│  │                             │    │
│  │  [ Keep it ]  [ Cancel     │    │
│  │                 class ]     │    │
│  └─────────────────────────────┘    │
└─────────────────────────────────────┘
```

The before/after numbers are the quarter of the class being canceled.



### B2. Too late to cancel (after cutoff)

Reserve/Cancel is replaced with an explanation. The credit stays spent until staff cancel the signup from Attendees, which returns it (Flow G4). Cutoff is **a duration before start** (e.g. 24 hours before), not a clock time that day.

```
│  Cancellation closed 24 hours       │
│  before start                       │
```

A cutoff of 0 minutes says **Cancellation closed at start**.

---



## Flow C — Blocked states (still visible)

The class is never silently missing. The member can open it and read why they cannot reserve.

### C1. Class is full

```
│  Open Vault                         │
│  Full                               │
│  ████████████████████  FULL         │
│                                     │
│  ┌─────────────────────────────┐    │
│  │      Class is full          │    │
│  └─────────────────────────────┘    │
```

**Talking point:** MVP is a hard stop. Waitlist is a later phase.

### C2. Wrong group / age

```
│  Elite Development                  │
│  2 of 8 spots taken                 │
│                                     │
│  Emma is in Open / All Ages.        │
│  This class is Elite Development.   │
│                                     │
│  ┌─────────────────────────────┐    │
│  │     Not eligible            │    │
│  └─────────────────────────────┘    │
```

The row shows the same sentences above its **Not eligible** label. Age uses the class date: `Emma is 12. This class is for ages 14–18.` (or `age 14 or older`, `age 12 or younger`). A class with an age limit and no readable birth date says `Emma’s age is not on the profile.` An athlete with no training group is treated as Open / All Ages here, and the profile still shows no groups. A class this athlete already reserved stays reserved and can be canceled. Walk-in search labels an ineligible athlete **Not eligible**. Picking them shows the reason and only a Close button, with no add-credit step.



### C3. No usable credits

Schedule banner + class detail both point at website registration. In-app purchase is **not** MVP.

```
┌─────────────────────────────────────┐
│  💬         SCHEDULE            ☰   │
│                                     │
│  Emma · Open / All Ages      [▾]    │
│  ┌─────────────────────────────┐    │
│  │ 0 remaining · 0 reserved    │    │
│  │ Register on the website to  │    │
│  │ add classes for this period.│    │
│  │        [ Open website ]     │    │
│  └─────────────────────────────┘    │
│                                     │
│  Classes still list as usual,       │
│  with Reserve replaced by           │
│  “Register to reserve”.             │
└─────────────────────────────────────┘
```

Credits bought on the website show up here automatically. Staff no longer need to type that purchase into Zen Planner for beta users.

### C4. Cutoff passed / not yet started / display-only / canceled


| Situation                             | What the member sees                                      |
| ------------------------------------- | --------------------------------------------------------- |
| Reservation cutoff passed             | “Reservations closed 24 hours before start”               |
| Package start date is in the future   | “Credits start Oct 1 (next quarter)”                      |
| Credits run out before that class     | “Credits expire before this class”                        |
| Meet / break / `isReservable = false` | “View only” — no Reserve button                           |
| Class canceled by staff               | “Canceled” — still on the calendar, not reservable        |
| Hidden class                          | Does not appear on the member schedule at all             |


---



## Flow D — Private lesson (pay at reserve, no card charge)

Private lessons use the same Schedule tab. There is **no request / wait / approve loop in MVP**. A lesson is a normal class configured with a dollar price, a small capacity, and notify-on-reserve. It does not spend group credits, and the website does not sell lesson packs.

Reserving a credit class is still one tap (Flow A). Reserving a **dollar** class asks the member to confirm the price, then saves the spot. MVP does not call PayPal. Staff send the invoice themselves. With **Notify coach on reserve** on, each coach on that date gets one message in their own Notifications conversation (L30).

### D1. Member sees a lesson slot

```
│  ┌─ Private ────────────────────┐   │
│  │ 5:00–5:45 PM            0/1  │   │
│  │ Private Lesson               │   │
│  │ Coach Ramirez                │   │
│  │ $45                          │   │
│  │           [ Reserve ]        │   │
│  └──────────────────────────────┘   │
```

### D2. Price confirm (no charge)

```
│  ┌─────────────────────────────┐    │
│  │ Reserve this lesson?        │    │
│  │                             │    │
│  │ Private Lesson · $45        │    │
│  │ Tue Aug 25 · 5:00–5:45 PM   │    │
│  │                             │    │
│  │ Your spot is saved. A coach │    │
│  │ will send the invoice.      │    │
│  │                             │    │
│  │  [ Back ]    [ Reserve ]    │    │
│  └─────────────────────────────┘    │
```

Optional note still exists on class detail (“Working 13' 7" this week”). To give the spot back, they Cancel — same confirm as Flow B. If the slot is already taken: **Full**.

---



## Flow E — Profile: remaining classes, progress, history

**Who:** the athlete on their own profiles (`reserve_classes`), and staff with `manage_credits` on any profile. Not every profile viewer.  
**Where:** existing Athlete Profile tab, new section below the current stats.

### E1. Profile additions

```
┌─────────────────────────────────────┐
│ 9:41                           ▂▅▇  │
├─────────────────────────────────────┤
│  💬                         ☰       │
│         [ profile photo ]           │
│         EMMA DUNNE                  │
│         #12  ·  PR 12'6"            │
│                                     │
│   Age    Height   Weight   Pole     │
│   16      5'7"     125    14' 155   │
│                                     │
│       ‹   WINTER QUARTER   ›        │
│                                     │
│           8 left                    │
│        ╭──────────╮                 │
│       ╱   8 / 16   ╲                │
│      │    remaining  │              │
│       ╲  8 attended ╱               │
│        ╰──────────╯                 │
│                                     │
│  Open / All Ages                    │
│  8 remaining · 3 reserved           │
│  4 expire Sep 30                    │
│                                     │
│  [ Upcoming classes ]               │
│                                     │
│  (existing medals, records, meets)  │
└─────────────────────────────────────┘
```

Semicircle is remaining vs total purchased for the quarter on screen. “Attended” means checked in, not merely reserved. Training group labels appear only when the profile has groups set. Tapping the quarter block opens **Class history** (Flow E3). **Upcoming classes** already ships from task 7.2.

**Empty state:** when no finite or unlimited grant covers the quarter on screen, hide the semicircle and show `No classes this quarter`. The attended count and the chip line still show. That sentence stays the same on the next quarter.

The line under the meter is the quarter chip with the name left off. The heading already names the quarter. The arc’s remaining count is that same number. The arc is green when the quarter is unlimited or at least two thirds of the credits remain, yellow from one third up to that, and red below that.

Small arrows sit on the left and right of the quarter label. The right arrow shows the next quarter. The left arrow returns to the current quarter. The arrow with nowhere to go is disabled. A horizontal swipe moves between those same two quarters. It opens on the current quarter unless nothing covers this quarter and something covers the next one. There is no earlier quarter and no quarter after the next one.

Training group is **read-only** for the athlete. Staff change it on **Edit Profile** (Flow J), not a separate screen.

### E2. Upcoming classes (from profile)

From your own profile, this is the schedule tab. The schedule stays underneath, so Back returns there. The chip at the top is the selected calendar day’s quarter, the same chip as the schedule. Canceling a row previews that class’s quarter. The list is every upcoming reservation, however far out, not only the months the calendar has loaded. The row is the schedule row, so a class description shows here too, two lines, above the class note. No description adds no line.

From another athlete’s profile, the same link stays on the team tab. It shows when you can already open their class history: `manage_credits`, or one of your own profiles that is not the selected one and you have `reserve_classes`. That list is their reservations. It does not switch the schedule tab. With `manage_classes`, each reserved row has **Cancel** on the right (L65): the same confirm as staff cancel on the attendees row (`Cancel Emma's reservation?` / `1 credit is returned. Emma gets a message in Notifications.` / Back, Cancel for Emma), and the athlete gets the L31 message. The list then reloads and the row is gone, the same as your own list. The rows are the schedule rows, but tapping one does not open the class. A canceled class has no button. Without `manage_classes` the rows have no buttons.

Rows are grouped under sticky day headers in the same form as the schedule (`Tuesday, Dec 2`, and `Today, Tuesday, Dec 2` when the class is today). The header uses the same tint background and accented letters as the schedule. Several classes on one day share that header. The header stays put while that day’s cards scroll. The card starts with the time.

```
┌─────────────────────────────────────┐
│  ←        Upcoming classes          │
├─────────────────────────────────────┤
│  TUESDAY, DEC 2                     │
│  4:00–6:00 PM                       │
│  Open Vault              Reserved   │
│                                     │
│  5:00–5:45 PM                       │
│  Private · Ramirez       Reserved   │
│                                     │
│  THURSDAY, DEC 4                    │
│  4:00–6:00 PM                       │
│  Open Vault              Reserved   │
└─────────────────────────────────────┘
```

Another athlete's list, staff with `manage_classes` (L65):

```
│  TUESDAY, DEC 2                     │
│  4:00–6:00 PM                       │
│  Open Vault              Reserved   │
│                          [ Cancel ] │
│                                     │
│  5:00–5:45 PM                       │
│  Open Vault              Reserved   │
│                          [ Cancel ] │
```



### E3. Class history

Opened by tapping the progress block. Newest first. Staff credit adjustments show as their **own lines** (they are new package records, not silent edits of the original purchase). The header filter icon opens the same slide-out shell as the jumps log. Inside: **Current Quarter**, the previous eight quarters, and a custom date range. The icon tints when the range is not the current quarter. A line under the header names the range.

```
┌─────────────────────────────────────┐
│  ←         Class history     Filter │
├─────────────────────────────────────┤
│  Current Quarter                    │
│                                     │
│  Aug 25  Open Vault                 │
│          Attended                   │
│                                     │
│  Aug 20  Open Vault                 │
│          Missed (reserved, no       │
│          check-in)                  │
│                                     │
│  Aug 12  Makeup credit              │
│          +1 · exp Sep 30            │
│                                     │
│  Aug 1   Quarterly package          │
│          +16 · exp Sep 30           │
│                                     │
│  Jun 30  Unused credits expired     │
│          −2                         │
└─────────────────────────────────────┘
```

Credit lines use the inventory text (`+16 · exp Sep 30`). A canceled class does not say Missed. A class that was later removed still lists the visit, under the series name, or `Class` when that series is gone.

**Talking point:** PDF/CSV export is later. MVP is this in-app list.

### E4. Attendance marks on the Schedule (past)

Past rows sit in the same scrolling agenda, dimmed. A past reservation that was checked in says **Attended**. One that was not checked in says **Missed**. A canceled class does not say Missed. Today and future stay **Reserved** until check-in.

```
│  TUESDAY, AUG 25                    │
│  ┌──────────────────────────────┐   │
│  │ 4:00–6:00 PM                 │   │
│  │ Open Vault          Reserved │   │
│  └──────────────────────────────┘   │
│                                     │
│  THURSDAY, AUG 20   (dimmed)        │
│  ┌──────────────────────────────┐   │
│  │ 4:00–6:00 PM                 │   │
│  │ Open Vault           Attended│   │
│  └──────────────────────────────┘   │
│  TUESDAY, AUG 18    (dimmed)        │
│  ┌──────────────────────────────┐   │
│  │ 4:00–6:00 PM                 │   │
│  │ Open Vault             Missed│   │
│  └──────────────────────────────┘   │
```

---



# Part 2 — Coach screens

Hidden unless the user has the matching permission. Coaches still use the same Schedule tab — extra actions appear in place.

---



## Flow F — Check in a class (personal phone)

**Permission:** `manage_attendance`  
**Goal:** fast tap-to-present on the coach’s own phone. No kiosk mode, no athlete self check-in in MVP.

### F1. Entry

**Check in** on the schedule row opens the attendees screen. It shows when check-in is open: `manage_attendance`, today or earlier, and the class is not canceled. **View attendees** on class detail opens the same screen, including for a future class, where the names show without a Check in control.

### F2. Attendees screen

Each person has their own tertiary **Check in** button, with a large tap target, when check-in is open. After the tap the label is **Checked in** beside a filled circle. Before that, the circle is empty. Tapping it again undoes the check-in. Tapping the name opens the profile. A future class still shows the names, without the button.

```
│  RESERVED                           │
│  ┌─────────────────────────────┐    │
│  │ (photo) Emma Dunne          │    │
│  │  14'7" 180                  │    │
│  │  Poles: 14' 150 UCS ·       │    │
│  │    10' 8" 90 UCS            │    │
│  │            Checked in (●)   │    │
│  └─────────────────────────────┘    │
│  ┌─────────────────────────────┐    │
│  │ [BL] Ben Lee                │    │
│  │                   Check in  │    │
│  └─────────────────────────────┘    │
│                                     │
│  [ + Reserve ]                      │
│  [ + Walk-in ]                      │
│                                     │
│  WALK-INS                           │
│  ┌─────────────────────────────┐    │
│  │ [CR] Chris Ruiz             │    │
│  │   added at 4:12 · 1 credit  │    │
│  │            Checked in (●)   │    │
│  └─────────────────────────────┘    │
```

**Interaction:** the name and the button are separate presses. No extra confirm on the happy path. Each row shows the athlete’s profile photo, or initials when they have none. **+ Walk-in** is a secondary button under the reserved list. **+ Reserve** sits with it for `manage_classes`, including a future class where Walk-in is hidden. It is hidden on a canceled or view-only class. The sheet searches athletes the same way as a walk-in. The signup is a reservation (`walkIn` false) and spends a credit. The cutoff, a full class, and group or age do not block it. A shortfall offers the same add-credit step. Close before either action adds nothing and reserves no one. A profile in one or more training groups shows those labels under the name (`Fly Kids, Elite Development`). No groups means no group line. A reservation note that is not empty shows under the name, below those labels. An empty note adds no line. Anyone who can open this list can read it. It is not editable here. Poles chosen at reserve (L6) show below the note as `Poles: 14' 150 UCS · 10' 8" 90 UCS`; no poles adds no line. A walk-in row on this coach view keeps the added-at and cost line after the labels, separated by ` · `.

Someone who reserved and is never checked in is a **no-show**. There is no separate “mark no-show” button — the credit was already taken at reserve time.

### F3. Walk-in

Athlete showed up without a reservation. Staff add them and deduct a credit.

The athlete search is a sheet that slides up from the bottom.

```
┌─────────────────────────────────────┐
│               Add walk-in           │
├─────────────────────────────────────┤
│  Search athletes                    │
│  ┌─────────────────────────────┐    │
│  │  ruiz                       │    │
│  └─────────────────────────────┘    │
│                                     │
│  Chris Ruiz                         │
│  Open / All Ages · 4 remaining      │
│                                     │
│  Maya Ruiz                          │
│  Fly Kids · 11 remaining            │
└─────────────────────────────────────┘

Then confirm:

│  ┌─────────────────────────────┐    │
│  │ Add Chris Ruiz to           │    │
│  │ Open Vault?                 │    │
│  │                             │    │
│  │ 1 credit will be deducted.  │    │
│  │ 4 remaining → 3 remaining   │    │
│  │                             │    │
│  │  [ Cancel ]     [ Add ]     │    │
│  └─────────────────────────────┘    │
```

If they have **zero credits**, it is **two steps in one flow** (not two disconnected screens). Staff with `manage_credits` add a credit first (that add is a **new history record**), then check them in. Staff without that permission are told to ask an admin.

Going negative so the next purchase pays it back is **not decided**. It is parked as L16 in the later-phases doc.

```
│  Chris has 0 remaining.             │
│                                     │
│  Step 1 of 2                        │
│  [ Add 1 credit ]                   │  ← only if manage_credits
│                                     │
│  Then:                              │
│  [ Check in with that credit ]      │
│                                     │
│  or, without the perm:              │
│  An admin needs to add a credit     │
│  before you can sign them in.       │
```

---



## Flow G — Create and edit classes

**Permission:** `manage_classes`  
**Entry:** `+` on the Schedule header, or Edit on class detail.  
**Pattern:** bottom sheet / full-screen form, large controls, mobile-first. Not a desktop admin site.

### G1. Schedule tab with staff controls

```
┌─────────────────────────────────────┐
│  💬         SCHEDULE         +  ☰   │
│                                     │
│  Emma · Open / All Ages      [▾]    │
│  ...same member calendar...         │
│                                     │
│  Staff also see hidden classes,     │
│  with a [👁̸ Hidden] badge.           │
│  Canceled classes stay on the list  │
│  marked Canceled.                   │
└─────────────────────────────────────┘
```

Hidden classes appear for staff so they can edit them; members never see them. A hidden class shows an amber `Hidden` badge with an eye-off icon beside its title, on past rows too, in Upcoming classes, and under the title on class detail (L64). The month grid marks it with a ×.

### G2. Create class — main sheet

One form covers every current use case (open class, age-restricted, private, meet, break, event). There is no separate “class types” catalog in MVP. Staff fill in the properties.

```
┌─────────────────────────────────────┐
│  ←           New class              │
│                      [ Copy from ▾] │
├─────────────────────────────────────┤
│  Title                              │
│  ┌─────────────────────────────┐    │
│  │ Open Vault                  │    │
│  └─────────────────────────────┘    │
│                                     │
│  Date        Start       End        │
│  Aug 25      4:00 PM     6:00 PM    │
│                                     │
│  Location                           │
│  DC Vault                           │
│                                     │
│  Repeat                             │
│  Custom                      [▾]    │
│  Ends (optional)       Sep 30       │
│  Sun  11:30 AM – 1:00 PM            │
│  Tue   6:00 PM – 8:00 PM            │
│       The Pit                       │
│       Require pole selection [ON]   │
│  Thu   7:00 PM – 8:30 PM            │
│  [ + Add day / time ]               │
│                                     │
│  Visible on member schedule  [ON]   │
│  Members can reserve         [ON]   │
│                                     │
│  Capacity                      18   │
│                                     │
│  Cost                               │
│  (•) Credits   ( ) Money   ( ) Both │
│  Credit cost                    1   │
│  Dollar cost               $____    │
│                                     │
│  Allowed groups                     │
│  [x] Open / All Ages                │
│  [x] Adult                          │
│  [ ] Elite Development              │
│  [ ] Fly Kids                       │
│                                     │
│  Age limits (optional)              │
│  Min ____   Max ____                │
│                                     │
│  Reserve until                      │
│  24 hours before start       [▾]    │
│  Cancel until                       │
│  24 hours before start       [▾]    │
│                                     │
│  Coaching staff                     │
│  [ + Add coach ]                    │
│  Ramirez, Chen                      │
│                                     │
│  Color                         Red  │
│                                     │
│  Note for athletes                  │
│  ┌─────────────────────────────┐    │
│  │ Bring a 14' pole for step 5 │    │
│  └─────────────────────────────┘    │
│                                     │
│  Notify coach on reserve     [OFF]  │
│                                     │
│  ┌─────────────────────────────┐    │
│  │          SAVE CLASS         │    │
│  └─────────────────────────────┘    │
└─────────────────────────────────────┘
```

**Copy from** duplicates settings from an existing class so weekly setup is not retyped.

**Custom repeat:** a series can be mixed days and times (Sunday 11:30, Tuesday 6 PM, Thursday 7 PM) instead of “every Tuesday only.” Simple weekly is still the default shortcut. The day list starts on the weekday of the series start date, then the rest of the week, wrapping after Saturday. Add weekday picks the next free day in that order. Changing the series start date reorders the rows and the picker. Days already chosen stay on their weekdays. There is one facility field. It shows the place for the date you have open. Saving this date stores that place on the date. Saving the whole series stores it on the series when you changed the field. Each weekday row can set its own facility and address. A blank row keeps the series name and address. Tuesday above is at The Pit; Sunday and Thursday stay at the series facility. Saving this date does not change the weekday row.

**Require pole selection (L6):** each weekday row has its own switch, off by default (Tuesday above is on). A class that does not repeat shows one switch for its date. Editing one date shows one switch for that date; saving this date stores it on the date only, so a Tuesday can be turned off without changing the weekday row. On a date where it is on, members choose poles before reserving (A3).

**End date** is required before the app saves a repeating series. That last date is included. Saving one date of a series does not require an end date and does not write one. The server still accepts a series with no end date. A one-week camp sets the end on the last day and adds a slot for each weekday it meets. A class that does not repeat is a single date.

**Cutoffs** are **how long before start**, not “3:30 PM that day.” Same idea for reserve and cancel (often both 24 hours before).

**Cost** is credits, money, or both. Charging mechanics for dollar cost are a follow-up engineering session. The fields are here so staff can describe events and lessons correctly.

**Display-only** (meets, breaks): turn **Members can reserve** off. The item still shows on the schedule.

**Notify coach on reserve:** when on, each coach listed on that date gets `QA Athlete reserved Open Vault on Aug 25 at 4:00 PM.` with View class in their own Notifications conversation. The coach who made the reserve, and the athlete who was reserved, are not told.

**Private lesson:** capacity 1 (or 2 for semi-private), notify-coach as needed, credit and/or dollar cost. **Requires approval is not on this MVP form** — the slot reserves immediately like any other class.

### G3. Edit this one vs the whole series

Saving a repeating class asks:

```
│  ┌─────────────────────────────┐    │
│  │ Save changes to             │    │
│  │                             │    │
│  │ ( ) This class only         │    │
│  │     Tue Aug 25              │    │
│  │                             │    │
│  │ ( ) Entire series           │    │
│  │     Sun / Tue / Thu         │    │
│  │                             │    │
│  │  Notify reserved athletes   │    │
│  │  [OFF]                      │    │
│  │  People reserved on a       │    │
│  │  changed date get one       │    │
│  │  message. Time, date,       │    │
│  │  place, and cancel count.   │    │
│  │  Past dates are skipped.    │    │
│  │                             │    │
│  │  [ Cancel ]      [ Save ]   │    │
│  └─────────────────────────────┘    │
```

The notify switch starts off. The sentence under it shows whenever the switch does, including while it is off. The optional message appears only while the switch is on. The switch appears when this save changes the time, date, or location for the scope they pick. A title-only save does not ask. Staff can **save without notifying**. Bulk “update pole note on every week of the series” is **not** a separate MVP tool — series edit covers the whole series, single-instance edit covers one day. Moving one class to another day is a single-instance edit. The other weeks stay on their usual days. Moving a class that does not repeat changes that class’s date.

### G4. Cancel a member’s reservation (staff)

On each attendees row, staff with `manage_classes` get a ⋯ popover. Cancel deletes the signup and returns the credit, including after the member cutoff and after the class has started. A free or dollar class used no credit. Adjust credits opens the existing screen with the Athletes roster anchored underneath. The athlete gets one message in their Notifications conversation (L31), with View class. A profile on the staff member's own account gets none, and the confirm leaves that line out.

```
│  Emma Dunne                    ⋯    │
│                                     │
│  ⋯ menu:                            │
│  ┌─────────────────────────────┐    │
│  │ View profile                │    │
│  │ Cancel reservation          │    │
│  │ Adjust credits              │    │  ← only if manage_credits
│  └─────────────────────────────┘    │

Then:

│  Cancel Emma's reservation?         │
│  1 credit is returned. Emma gets a  │
│  message in Notifications.          │
│                                     │
│  [ Back ]     [ Cancel for Emma ]   │

Emma's Notifications:

│  Your reservation for Open Vault on │
│  Aug 25 at 4:00 PM was canceled.    │
│  1 class was returned.              │
│  View class                         │
```

### G5. Cancel class vs delete class

These are different. Canceling a **person** is G4. Canceling or deleting the **class itself**:

```
CANCEL CLASS (reversible)
┌─────────────────────────────────────┐
│  Cancel Open Vault?                 │
│                                     │
│  It stays on the calendar marked    │
│  Canceled. Members still see it.    │
│                                     │
│  ( ) This class only                │
│  ( ) Entire series                  │
│                                     │
│  Notify reserved athletes    [OFF]  │
│  People reserved on a changed date  │
│  get one message. Time, date,       │
│  place, and cancel count. Past      │
│  dates are skipped.                 │
│                                     │
│  [ Back ]     [ Cancel class ]      │
└─────────────────────────────────────┘

DELETE CLASS (permanent — extra confirm)
┌─────────────────────────────────────┐
│  Delete Open Vault?                 │
│                                     │
│  This removes it from the calendar. │
│  It cannot be undone.               │
│                                     │
│  ( ) This class only                │
│  ( ) Entire series                  │
│                                     │
│  Type DELETE to confirm             │
│  ┌─────────────────────────────┐    │
│  │                             │    │
│  └─────────────────────────────┘    │
│                                     │
│                                     │
│  [ Back ]     [ Delete forever ]    │
└─────────────────────────────────────┘
```

Delete does not notify. Cancel does, unless staff turn notify off or they are restoring a canceled class.

---



## Flow H — Message the class

**Permission:** `manage_classes` or `manage_attendance`

Uses the **existing messaging** system. Staff tap the message icon on the class screen header. That opens a centered dialog, and Send posts into one group for that date. The inbox name includes the class and the date. Reserved athletes and walk-ins can read it and reply. A later send uses that same group. Someone who is no longer on the class does not get the later message.

Class cancel / time / location changes do **not** use this thread. Each reserved athlete gets one message in their own Notifications conversation (Flow K). Staff can still save those edits with notify **off**. Auto-delete is **not MVP**, but the rule is already decided: **all class conversations** (this thread included) after ~2 weeks; **all other message types**, including Notifications, after 6 months.

```
│  ┌─────────────────────────────┐    │
│  │ Message Open Vault (7)      │    │
│  │                             │    │
│  │ Pit is running 20 min late. │    │
│  │ Start at 4:20.              │    │
│  │                             │    │
│  │         [ Send ]            │    │
│  └─────────────────────────────┘    │
```

The count is everyone on that date, reserved and walk-ins. Nobody signed up says **No one is on this class yet.**

---



# Part 3 — Admin screens

Admin has every permission above, plus credit and training-group tools. Coaches only see these if those permissions are assigned to them personally.

---



## Flow I — Add or remove credits

**Permission:** `manage_credits`  
**Entry:** athlete profile (someone else’s), and Adjust credits on an attendees row. Both open this screen with the Athletes roster anchored underneath.  
**MVP:** add/remove only. No cutoff override, no required reason field, no audit log UI. The screen says the member will get a notification. Saving posts that message in the athlete’s Notifications conversation.

Each add or remove is a **new package / credit record** so history stays honest. It does **not** silently rewrite the original quarterly purchase.

### I1. Staff actions on someone else’s profile

These sit with the existing staff buttons (View Contact, View Jumps, Edit Roles). Training group is **not** a separate button — it lives on Edit Profile (Flow J).

```
┌─────────────────────────────────────┐
│         EMMA DUNNE                  │
│         Open / All Ages             │
│         7 remaining · 4 expire Sep 30│
│                                     │
│  [ View Contact Info ]              │
│  [ View Athlete's Jumps ]           │
│  [ Edit User's Roles & Permissions] │
│  [ Edit Profile ]                   │  ← training group lives here
│  [ Adjust Credits ]                 │  ← manage_credits
└─────────────────────────────────────┘
```



### I2. Adjust credits sheet

The credits screen shows the chip and the package list. **Adjust credits** opens the add/remove form. Saving closes it and the list shows the new line. Add can turn on **Unlimited**. That is the only way to grant an unlimited package. A blank amount is rejected.

```
┌─────────────────────────────────────┐
│  ←         Adjust credits           │
├─────────────────────────────────────┤
│  Emma Dunne                         │
│  7 remaining · 1 reserved · 4 expire Sep 30 │
│                                     │
│  PACKAGES                           │
│  Quarterly · 7 of 16 left           │
│  expires Sep 30                     │
│                                     │
│  ┌──────────┐    ┌──────────┐       │
│  │  + Add   │    │ − Remove │       │
│  └──────────┘    └──────────┘       │
│                                     │
│  Amount                             │
│  ┌─────────────────────────────┐    │
│  │ 1                           │    │
│  └─────────────────────────────┘    │
│                                     │
│  This creates a new credit record   │
│  (history), not an edit of the      │
│  original package.                  │
│                                     │
│  Expiration                         │
│  End of current quarter      [▾]    │
│  Sep 1 – Nov 30                     │
│  Other seasons, Custom dates,       │
│  or No expiration                   │
│                                     │
│  Emma will get a notification.      │
│                                     │
│  ┌─────────────────────────────┐    │
│  │           SAVE              │    │
│  └─────────────────────────────┘    │
└─────────────────────────────────────┘
```

Typical uses: walk-in with no credits, goodwill makeup, fixing a website sync mistake. A late cancel that should give the credit back is Flow G4.

If the profile is not linked to an athlete, the screen does not show the form. It tells staff to edit the profile and choose an **Associated Athlete** (the website registration), with a button that opens Edit Profile.

### I3. End a package (unlimited, or a finite grant)

Add and remove still create a new history line. They cannot take an unlimited package away, because there is no count to subtract. **End package** sets that grant’s expiration to now and keeps the row. A **Credit removed** line has no End package button.

```
│  Unlimited Classes                  │
│  through Nov 30                     │
│                                     │
│  [ End package ]                    │
│                                     │
│  Ends Emma’s unlimited package      │
│  today. The history line stays.     │
│  Classes she already reserved       │
│  stay reserved.                     │
│                                     │
│  [ Back ]          [ End package ]  │
```

Afterward the chip falls back to any finite credits she still has, or to 0. Staff who want to leave her a few classes end this grant, then add a finite one.

---



## Flow J — Training group on Edit Profile

**Permission:** `edit_training_group`  
**Not** editable by the athlete.  
**Not** a standalone screen — the field is on the existing **Edit Profile** form.

```
│  Edit profile · Emma Dunne          │
│                                     │
│  (existing name, bio, measurements) │
│                                     │
│  Training group                     │
│  [ Fly Kids ] [ Adult ]             │
│  [ Open / All Ages ] [ Elite ]      │
│  More than one can be selected.     │
│  Controls which classes Emma        │
│  is eligible for.                   │
│                                     │
│  [ Cancel ]              [ Save ]   │
```

A profile can be in more than one group. Saving with none selected leaves the group unset. Without `edit_training_group`, the field is hidden on that form.

---



## Flow K — Class canceled or moved (Notifications)

When staff cancel a class or change its time, date, or location, they get an optional message field and a **notify** toggle. Each athlete reserved on an affected upcoming date gets **one** message in a private Notifications conversation. A series change is still one message per person. Staff can save with notify **off**. Restore and delete do not ask.

```
│  ┌─────────────────────────────┐    │
│  │ Time changed                │    │
│  │ 4:00 PM → 4:30 PM           │    │
│  │                             │    │
│  │ Notify reserved athletes    │    │
│  │ [ON]                        │    │
│  │                             │    │
│  │ Optional message            │    │
│  │ ┌───────────────────────┐   │    │
│  │ │ Thunder delay — still │   │    │
│  │ │ on for 4:30.          │   │    │
│  │ └───────────────────────┘   │    │
│  │                             │    │
│  │  [ Don’t save ]  [ Save ]   │    │
│  │                  [ Save &  │    │
│  │                    notify ] │    │
│  └─────────────────────────────┘    │
```

The athlete opens Notifications from the message list. They can read it and cannot reply. A message from the server is shown as from DC Vault. The athlete’s own message still uses their name. Each date says what changed, including the previous value, and **View class** opens that date on the schedule. To ask a question, the member taps **Ask for help** on class detail or in More (L28), which opens a normal conversation with DC Vault.

Member lock screen (the existing message push):

```
│  ┌─────────────────────────────┐    │
│  │ DC Vault                    │    │
│  │ Open Vault on Aug 25 moved  │    │
│  │ from 4:00 PM to 4:30 PM     │    │
│  │ Thunder delay — still on    │    │
│  │ for 4:30.                   │    │
│  └─────────────────────────────┘    │
```

Tapping opens that athlete’s Notifications conversation. MVP does not add a second push channel. No 24-hour class reminder in MVP. Message auto-delete is later: class conversations ~2 weeks, other messages (including Notifications) 6 months.

---



## Flow L — Class packages

**Permission:** `manage_classes`  
**Where:** More → Administrator → Classes → Class packages. The website only reads the list. Training groups is the other item in that Classes submenu (task 8.3, no wireframe).

Staff create the products registration can sell. The first nine (Fly-Kids, Adult, All Ages, including Unlimited) are seeded once. After that, this screen is how packages change.

```
│  ←           Class packages     +  │
│                                     │
│  ALL AGES                           │
│  4 Classes              $250    [>] │
│  8 Classes              $425    [>] │
│  15 Classes             $575    [>] │
│  Unlimited Classes      $825    [>] │
│                                     │
│  New package                        │
│  Name          8 Classes            │
│  Price         $425                 │
│  Group         All Ages          ▾  │
│  Credits       8                    │
│  Unlimited                     [OFF]│
│  Who can see it                     │
│  (•) Everyone                       │
│  ( ) Invite level  1 ▾              │
│  Show on website               [ON] │
│                                     │
│  [ Save ]                           │
```

The + in the header starts a new package. Tap a row to edit that package. Each group header has **Reorder**, which opens a drag sheet for that group only. Save rewrites the order inside the group. The groups themselves stay in a fixed order: Fly Kids, Adult, All Ages, then any other group alphabetically.

Turning **Show on website** off hides the package from registration and leaves credits already purchased. Invite level uses the same 1–5 codes as today. A hidden package stays off the form until someone enters a code of that level. The form says changes apply to future website sales; credits already purchased stay as they are.

---



# Part 4 — Website (member does not do this in the app)

MVP registration and payment stay on the **existing website**. A database flag chooses which package list checkout uses.

**Flag off (default):** today’s radios, including invite-only groups. No credits are created. Staff add credits by hand.

**Flag on:** the quarter picker stays. Class options come from the package catalog. Public packages show for everyone. A valid invite code reveals hidden packages of that invite level, and the code is still used up on purchase. PayPal, waivers, apparel, and facility stay. After payment, one credit grant appears on that athlete.

```
Website (catalog flag on)           App (new)
┌──────────────────────────┐         ┌──────────────────────────┐
│ Choose quarter           │         │ Emma · 16 remaining      │
│ Choose catalog package   │  ──►    │ 0 reserved               │
│ Invite code if needed    │  sync   │ 16 expire Sep 30         │
│ Sign waivers · PayPal    │         │ Reserve is enabled       │
└──────────────────────────┘         └──────────────────────────┘
```

People who already paid before the flag is turned on do not get grants automatically.

If they buy **next quarter early**, those credits have a start date. The app shows them as “starts Oct 1” and will not spend them on this quarter’s classes.

Admins with `manage_classes` edit the catalog in the app (name, price, who it’s for, class count or unlimited, public or invite-only). Turning a package off hides it here and leaves credits people already bought.

---



# Part 5 — What non-beta users still see

No new chrome, no disabled Reserve button, no “you don’t have access” empty state.

```
┌─────────────────────────────────────┐
│  💬         SCHEDULE            ☰   │
├─────────────────────────────────────┤
│            August 2026              │
│     (existing Google Calendar)      │
│                                     │
│  TUESDAY, AUG 25                    │
│  4:00–6:00 PM                       │
│  Open Vault                         │
│  DC Vault                           │
│                                     │
│  Tap → today’s event modal          │
│  (title, time, location, notes)     │
│  No Reserve.                        │
└─────────────────────────────────────┘
```

They keep reserving in Zen Planner until they are granted `reserve_classes`. Since 2026-12-17 the Base role has it, so this view is only for an account without Base.

---



## Staff notification summary (MVP)


| Event                                    | Who is notified            | How                                      |
| ---------------------------------------- | -------------------------- | ---------------------------------------- |
| Class canceled / time / location changed | Athletes reserved on an affected upcoming date | One message in that athlete’s Notifications conversation (unless notify is off) |
| Staff message the class                  | Reserved roster            | Class conversation                       |
| Staff add, remove, or end credits        | That member                | One message in that athlete’s Notifications conversation |
| Staff cancel one reservation             | That athlete (not one on the staff member’s own account) | One message in that athlete’s Notifications conversation |


---



## Not in this MVP (say this out loud)

Call these out so the review stays on launch scope. The writeups, and the place to mark Phase 2 versus Phase 3, are in [CLASS_RESERVATION_LATER_PHASES.md](./CLASS_RESERVATION_LATER_PHASES.md).

- Waitlist when a class is full
- Athlete self check-in or a front-desk tablet mode
- In-app package purchase, waivers, or discount codes
- **Automatic discounts** (early bird with a configurable time window, military, etc.) — still manual codes on the website for now
- **Auto-renewing memberships** — admin configures the cadence; customer signs up and can cancel anytime
- **Weekly-allotment packages** (e.g. 3 classes per week for the quarter; unused classes vanish that week) — MVP is total classes per period
- **Package expiration push** (~2 weeks before a package runs out)
- Private lesson request / approve (lessons reserve immediately after a price confirm)
- Charging a card when reserving a lesson (MVP shows the price; a coach sends the invoice)
- Lesson packs sold on the website registration form
- Structured pole picker (free-text note only)
- Bulk “reserve every Tuesday”
- Admin override of the reservation cutoff or eligibility (workaround: add a credit). Staff cancel already overrides the cancellation cutoff and returns the credit.
- Negative credits / walk-in overdraft paid back on next purchase (**parked — not decided**)
- Refunds in-app (coach handles money; admin adjusts credits)
- Email / SMS / 24-hour class reminders
- Auto-delete of messages (class conversations ~2 weeks; other types 6 months)
- Messaging a coach on the class (dropped; Ask for help goes to DC Vault, L28) and a lesson-reserved notice (L29). Credit changes and a staff cancel of one reservation (L31) already post in that athlete’s Notifications conversation. Notifying coaches when someone reserves (L30) posts in each coach’s own Notifications conversation.
- Personal Apple/Google calendar subscription
- Replacing the public website calendar or turning off Zen Planner for everyone
- A website calendar where coaches build classes. The app is the only editor for the dark launch.
- Weekday rows that start on the series start day. The dark launch lists Sunday first.

---



## Suggested walkthrough order (15–20 min)


| Min   | Show                                            | Ask them                                                            |
| ----- | ----------------------------------------------- | ------------------------------------------------------------------- |
| 1–2   | Who sees what / dark launch                     | Confirm beta is permission-based, Zen Planner stays                 |
| 2–6   | Flow A + B — reserve and cancel                 | Confirm one-tap Reserve + credit animation; cancel still confirms   |
| 6–8   | Flow C — full / ineligible / no credits         | Confirm classes stay visible with a reason                          |
| 8–9   | Flow D — private lesson price confirm       | Confirm no approval loop and no card charge        |
| 9–12  | Flow E — profile meter + history                | Confirm “attended” = checked in                                     |
| 12–15 | Flow F — check-in + walk-in                     | Confirm tap-to-present; two-step grant+check-in when at zero        |
| 15–17 | Flow G — create class sheet                     | Confirm custom series, relative cutoffs, cancel vs delete           |
| 17–18 | Flow H + K — class messages, silent save        | Message all is a class group. A time change is one Notifications message, and staff can save silently |
| 18–20 | Flow I + J — credits as new records + profile   | Confirm coaches may or may not get these                            |
| last  | Not in MVP                                      | Park waitlist, subscriptions, auto discounts, weekly packages       |


---



## Decisions already captured (from client review)

These used to be open UI questions. They are now in the PRD as well.

1. **Agenda:** single scrolling list, past dimmed, load about 2 weeks of past. No Upcoming / Past toggle.
2. **Roster for all members:** OK for now.
3. **Reserve is one tap on the schedule row** for credit classes (no confirm sheet). Credit chip animates remaining / reserved. Opening detail is optional. Cancel still confirms. Dollar-cost classes confirm the price and do not charge a card.
4. **Walk-in with zero credits:** two steps, one flow (add credit, then check in).
5. **Private lessons:** no approval system for MVP. They are a dollar-priced class. The member confirms the price; staff invoice outside the app.
6. **Header credit chip:** always visible; updates on reserve; remaining, reserved, and how many expire on the soonest date. A spendable unlimited grant shows `Unlimited` instead of a count.
7. **Calendar markers:** reserved vs unreserved days are a separate indicator from class-type color.
8. **Cutoffs:** duration before start (e.g. 24 hours before), not a clock time that day.
9. **Training group:** field on Edit Profile, not its own flow.
10. **Credit adjustments:** new record for history, not a silent edit of the original package. Ending a package (including unlimited) sets that grant’s expiration and keeps the row.
11. **Cancel vs delete class:** cancel stays on the calendar and is reversible; delete is permanent and confirmed (this one vs series).
12. **Class changes:** one message in each reserved athlete’s private Notifications conversation, with the option to save without notifying. Message all is one group for that date, including walk-ins, and those athletes can reply.
13. **Weekly-allotment (later):** unused classes vanish at week’s end (use-it-or-lose-it).
14. **Subscriptions (later):** admin sets the cadence; customer signs up and can cancel anytime.
15. **Early bird (later):** configurable duration, not a hardcoded window.
16. **Message auto-delete (later):** all class conversations ~2 weeks; all other message types 6 months.
17. **Per-weekday location:** each weekday in a series can have its own place and address. A blank weekday keeps the series name and address. One date can still differ on its own.
