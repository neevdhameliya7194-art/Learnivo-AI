# Moderation and admin procedures

How Learnivo's study groups are kept safe, who can do what, and what to do when something is reported. Written for the owner and anyone the owner makes a moderator. No technical background is needed.

Study groups are private and invite-only. There is no public feed, no search for groups and no direct messages. This document must stay true to the app: if a tool described here changes, update it in the same commit.

## 1. Who can do what

| Person | Can do |
|---|---|
| Any member | Post and reply in their group, share notes/quizzes/flashcards, remove their own posts and items, report a post or item, block another student (hides that student's posts and items for them only), leave |
| Group owner | Everything a member can, plus: remove any post or item in their group, remove a member (they cannot rejoin until allowed back), make a new invite code, close reports for their group, delete the group |
| Learnivo moderator | See **reported** content from every group, remove it, close reports, suspend an account from groups, freeze or unfreeze a group. Cannot browse groups, read unreported messages, or see anyone's email |
| The owner of Learnivo | Add and remove moderators (section 2). Has full database access through the Supabase dashboard, which is outside the app |

Members appear only under the name they chose for that group. Moderators never see email addresses in the console.

## 2. Becoming a moderator

Moderators are listed in the database table `platform_admins`. Nobody can add themselves: the table cannot be read or changed through the app. Only someone with the service key on their own computer can change it.

In a terminal in the project folder:

```powershell
npm run moderator -- list
```

```powershell
npm run moderator -- add someone@example.com "class representative, 2026"
```

```powershell
npm run moderator -- remove someone@example.com
```

The person must already have a Learnivo account with that email. After being added they see a **Moderator console** button on the Study groups screen (reopen the app once).

Keep the list short. Add only adults you know and trust. Remove a moderator as soon as they stop helping. A moderator account cannot be suspended, so removing the role is the remedy for a moderator who misbehaves.

## 3. The rules members see

Shown in every group under **Group rules**, and at the bottom of the Moderator console:

1. Keep it about studying, and be kind: no insults, bullying or hate.
2. Do not post phone numbers, addresses, passwords or other private details, yours or anyone else's.
3. No answers to live exams or graded tests, and no copied textbooks or paid material.
4. No advertising or spam. Links are shown as plain text; open them only if you trust the person.
5. Report anything that breaks these rules. The group owner and Learnivo moderators can remove posts and suspend accounts.

The single source of this text is `GROUP_RULES` in `packages/shared/src/groups.ts`.

## 4. What the app does by itself

- **Text only.** Posts are shown as plain text. Links are not clickable. No images, files or formatting.
- **Contact details.** A post that looks like a phone number or an email address is refused before sending. This is a simple pattern check and can be worked around, so rule 2 still needs enforcing by people.
- **Limits.** At most 6 posts a minute and 200 a day per student; the same message twice within ten minutes is refused; 2,000 characters per post; 2,000 posts per group (the oldest are dropped first); 20 reports a day per student.
- **No editing.** A post cannot be changed after sending, so a report always matches what was actually said.
- **Reports keep their evidence.** When something is reported, the server stores the first 500 characters and who wrote it. That record stays even if the post is later removed.
- **Everything is recorded.** Every moderator action is saved with the moderator's written reason. The record cannot be edited or deleted from the app.

There is no automatic detection of abusive language. Nothing is removed without a person deciding.

## 5. Handling a report

Open **Study groups → Moderator console → Open**. Each report shows what was said, the reason the reporter gave, the group, the author's group name and how many reports that author has in total.

Type your reason in the box at the top first. It is required and is kept in the record.

| Situation | What to do |
|---|---|
| Not against the rules (a disagreement, a wrong answer, a joke between friends) | **Close, no action** |
| Breaks a rule, first time, not serious | **Remove it** |
| Insults, bullying, or repeated rule-breaking | **Remove it**, then **Suspend author 7 days** |
| Private details of someone else, threats, sexual content, hate, or sharing answers to a live exam | **Remove it**, then **Suspend until lifted** |
| The whole group exists for something against the rules, or its owner is the problem | **Freeze group** (members can still read; nobody can post, share or join) |
| The post is already gone (the author or the group owner removed it) | The excerpt is still shown. Suspend if it deserves it, then **Close, no action** |

Aim to look at open reports once a day. The group owner sees the same report and may deal with it first; it then moves to **Closed** marked "Closed by the group owner".

**Be consistent and proportionate.** Start with the mildest action that solves the problem. Do not suspend for a single mild post. Do not act on a report about something you were personally involved in: ask another moderator.

## 6. Suspensions and frozen groups

A suspended student keeps full use of Learnivo for their own study. They can still read their groups. They cannot post, share, join or create groups until the suspension ends. The Study groups screen tells them they are suspended, until when, and the reason you wrote, so write reasons you would be comfortable with them reading.

To end a suspension early: **Moderator console → Suspended → Lift suspension**, with a reason.

To unfreeze a group: the report that led to the freeze shows **Unfreeze group** while it is open. If the report is already closed, the owner of Learnivo can unfreeze it in the Supabase dashboard (SQL editor): `select admin_freeze_group('<group id>', false, 'reason')` does not work there because the dashboard is not signed in as a moderator, so run `update study_groups set suspended_at = null, suspended_reason = null where id = '<group id>';` instead and note it by hand. A proper unfreeze list in the console is a known gap.

## 7. Serious situations

Some things are beyond what moderation inside an app should handle:

- **A threat of violence or self-harm, or anything involving the sexual exploitation of a minor.** Remove the content, suspend until lifted, and tell the owner of Learnivo straight away. The owner should preserve the record (do not delete the account) and contact the appropriate authorities. In India, cybercrime can be reported at https://cybercrime.gov.in and the national helpline is 1930; a child in danger can be reported to Childline on 1098. Check these are current before relying on them.
- **A request from the police or a court.** Only the owner of Learnivo responds. Do not hand over anything yourself.
- **A student asks for their data or to delete their account.** They can do both themselves in Profile → Account. Deleting the account removes their posts and shared items.

Learnivo has not had its moderation, privacy or child-safety arrangements reviewed by a lawyer. That review is required before any public launch (see `docs/PRIVACY.md`).

## 8. Appeals

A suspended student is told to reply to any account email they received from Learnivo. Those replies reach the Learnivo mailbox. When one arrives:

1. A moderator **other than the one who acted** reads the record (**Moderator console → Record**) and the report.
2. If the action was wrong or too harsh, lift the suspension with a reason that says so.
3. Reply to the student either way, briefly and politely.

## 9. Switching groups off

If moderation cannot keep up, the owner can hide study groups for everyone: set `EXPO_PUBLIC_GROUPS=0` in `mobile/.env`, then rebuild and republish (`npm run deploy:web`, `npm run build:apk`). Existing groups and their content stay in the database and reappear if it is switched on again.

## 10. What is checked automatically

`npm run test:moderation` runs 47 checks against the real database with throwaway accounts: who can read and post, the posting limits, that reports record the real text and author, that nobody can make themselves a moderator, that moderators see reports but not whole groups or emails, and that removal, suspension, freezing and the record all work. `npm run test:groups` runs 44 more on membership, sharing and owner tools. Both clean up after themselves.

## 11. Known gaps

- No automatic detection of abusive text, and the contact-detail check is basic.
- No list of frozen groups in the console (section 6).
- No in-app appeal form; appeals come by email.
- Moderators are not notified of new reports; they have to open the console.
- Blocking hides content for the blocker only; it does not stop the blocked student seeing the blocker's posts.
