# Measuring Learnivo (definitions)

the product spec §10 lists beta goals (AI success, D1/D7/D30 retention, first learning activity, satisfaction, crash-free use). These are hypotheses; this page says exactly how each number is counted, so it is not overstated. Moderators see the numbers in the app: Profile → Team inbox → Numbers (`/team`).

## Where the numbers come from

| Source | Who is counted | What is stored |
|---|---|---|
| `usage_days` | Only signed-in students who switch on **Privacy → Help improve Learnivo**. Off by default. | One row per student per day: activity count, study minutes, kinds of activity from a fixed list (tutor, quiz, review, …), number of error screens, platform. No content, no times of day, no device ids. Switching off deletes every row. |
| `feedback_reports` | Signed-in students who send feedback or a rating. | The message, optional attached question and answer, kind, area, rating, platform, app version. The team sees it without the account. Deleted with the account. |
| `ai_request_logs` | Every AI request that reached a provider (all students and guests). | Route, provider, model, outcome, time taken, token counts. No question, answer, user or guest id. Kept 90 days. |

Student numbers are shown only when **at least 5 students** share usage, and only as totals.

## Definitions

| Number | Definition | Goal (hypothesis) |
|---|---|---|
| AI success | `ok ÷ (requests − stopped)` over 30 days. `busy` = every free provider refused (rate limit); `invalid` = the answer failed the quality checks; `failed`/`interrupted` = error or broken stream. Requests refused before a provider (bad input, sign-in, daily limit) are not counted. | 98% |
| Typical answer time | Median time of `ok` requests, 30 days. | — |
| First learning activity | Of students whose first shared day is before today, the share with at least one activity on that day. | 80% |
| D1 / D7 / D30 | Of students whose first shared day is at least N days ago, the share with a shared day exactly N days later ("came back"). Also shown: any day on or after day N. | 60% / 35% / 20% |
| Error-free days | `1 − days with an error screen ÷ student-days`, 30 days. A proxy for crash-free sessions, not the same thing (native crashes that kill the app are not counted). | 99.5% |
| Rating | Average of each student's latest 1–5 rating. | 4.5 / 5 |
| Active today / 7 / 30 days | Distinct sharing students with a row in the period. | — |

## Known biases

- Only students who opt in are counted, so retention is likely higher than for everyone.
- "First day" is the first day a student shared, not the day they installed.
- A row's day is the student's own local date; the team's "today" and the retention windows use the database's UTC date, so a day can shift by one near midnight.
- Learning gain (Progress → Before and after) stays on the student's device and is not reported to the team.
