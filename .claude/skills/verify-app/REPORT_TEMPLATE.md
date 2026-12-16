# Verification: <feature in a few words>

- **When:** {{DATE}}
- **Branch:** {{BRANCH}}
- **Surfaces:** <iOS sim (device, iOS version) / Android emulator (AVD) / Website (Chrome)>
- **Accounts:** <qa-athlete, qa-coach, ...>
- **Data setup:** <scripts run, rows created, anything a reviewer needs to reproduce>

## Verdict

<One line: PASS, FAIL, or PARTIAL. Then what is not covered and why.>

## Recordings

| File | Surface | Account | What it shows |
| --- | --- | --- | --- |
| [ios-01-....mp4](ios-01-....mp4) | iOS | qa-athlete | <steps 1–4> |

## Steps

| # | Surface · account | Action | Expected | Actual | Result | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | iOS · qa-athlete | <tap ...> | <...> | <what the screenshot shows> | PASS | [ios-02-....png](ios-02-....png) |

## Issues found

<Bugs, visual problems (dark mode, clipped text, spacing), console or server errors. Each with the
step number and evidence file. "None" if none.>

## Not checked

<Anything in scope that was not exercised, and why.>
