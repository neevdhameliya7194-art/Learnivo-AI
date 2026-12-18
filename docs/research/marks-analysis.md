# MARKS app: feature study (2026-12-18)

Studied from MARKS's public Play Store listing and its web app (web.getmarks.app), viewed with the owner's own sign-in. Looked only: no answers checked, nothing posted or changed. Nothing here is copied into Learnivo: not MARKS's questions, solutions, wording, artwork, logos or exact layout. Learnivo builds its own versions of these common study-app patterns from official exam papers.

## Home
- Daily goal (default 30 questions a day, editable), "points earned today", daily-goal streak with a week strip, and a month heat-map of questions solved.
- "History of questions solved": questions solved, time per question, accuracy, by subject and period (week, month, 3 months).
- Chapter-wise PYQ banks for many exams: JEE Main, NTA Abhyas, BITSAT, KCET, WBJEE, TS/AP EAMCET, COMEDK, KVPY, JEE Advanced, MHT CET, NDA, IAT, VITEEE, NEST, MET.
- Paid: courses, digital books, premium. Free: flash cards, DPPs, concept notes, formula cards, board-exam PYQs (CBSE, HSC), "Recent chapters", "My Solutions".

## Exam page (e.g. JEE Main)
- Header: years covered, number of papers and questions.
- Tabs: Physics, Chemistry, Maths, Analysis.
- Filters: All classes / Class 11 / Class 12, units, Not started, Weak chapter; sort.
- "Continue solving" card for the last chapter.
- Chapter rows: number, name, latest-year question count with a trend arrow (up/down from the year before), and solved/total.
- Footer: subject bookmarks, subject analysis.
- Chapters follow the NCERT / NTA syllabus at a fine level (about 25 per subject), e.g. Maths splits coordinate geometry into Straight lines, Circle, Parabola, Ellipse, Hyperbola, and calculus into Limits, Continuity & differentiability, Differentiation, Application of derivatives, Indefinite and Definite integration, Area under curves.

## Chapter page
- Latest two years' counts; progress (solved, correct, accuracy) with a year range (1, 3, 5, 10 years, all).
- Entry points: All PYQs, Topic-wise PYQs, "Most relevant PYQ-based questions".
- Buckets: Beginner (easy), Rank booster (moderate), Advanced (tough), Must-do of the last 5 years, Top numericals.
- Resources: DPPs, topic notes.
- PYQ trends: questions per year split easy / moderate / tough.
- Topic-wise breakdown table (topic × easy / moderate / tough / total).

## Question list
- Tabs All PYQs / Topic-wise; Practise chapter; Take chapter test.
- Filters: hide attempted, has video solution, years, attempt status, difficulty, question type; sort new-to-old.
- Rows: question text preview, paper (e.g. "JEE Main 2026 (08 April Shift 2)").
- Footer: test history, analysis, bookmarks, mistakes.

## Question screen
- Top: "Exam >> Chapter", question number, timer, bookmark, settings.
- Paper and shift label; question text; options as a 2×2 grid (A–D).
- Bottom bar: Previous, Check answer, Next. Keyboard: Enter checks, ←/→ move.
- Settings: auto-start timer, solution mode, show other students' performance, re-attempt a wrong question without revealing the answer, note visibility.
- After checking: official solution and students' solutions (from the Play Store screenshots), plus how other students did.

## What Learnivo does differently
- Questions are NTA's / IIT's own printed pictures, not retyped text, so they match the official paper exactly.
- Solutions: written by AI at build time and kept only if their final answer matches the official answer key; always labelled as AI-written.
- No paid tier, no leaderboard (the product spec §7), progress private.

## Full walk-through (second pass, every control)

### Exam page
- Header: back, search, ⋮. Title, years, papers, questions.
- Tabs: Physics, Chemistry, Maths, Analysis (each tab its own icon and colour).
- Chip row: filter-panel icon; All classes / Class 11 / Class 12; units dropdown (Chemistry: Physical, Inorganic, Organic; similar for others); Not started; Weak chapter.
- "Showing all chapters (n)" + Sort.
- Filter & sorting panel (left rail of sections, right content, Clear filters, Cancel / Show results):
  - Sort: Default, A–Z, Z–A, Importance high→low, low→high.
  - Recommended chapter: Not started, Strong, Weak, Average.
  - Syllabus chapter: As per syllabus, Reduced, Removed, All.
  - Importance: high output/high input, high/low, low/low, low/high (questions asked vs effort).
  - Class: all, 11, 12. Units.
- Continue-solving card. Chapter rows: index, name, "2026: n Qs" with ↑/↓ vs the year before, solved/total.
- Bottom bar: subject bookmarks, subject analysis.
- Analysis tab: overall % solved with a bar per subject (solved/total), year range (1, 3, 5, 10 years, all); attempt analysis weekly/monthly, All/Easy/Moderate/Tough, last-4-weeks charts of questions attempted, time per question and accuracy; exam date countdown.

### Chapter page
- Progress with year range; All PYQs (n), Topic-wise (n topics), Recommended set; buckets Beginner/easy, Rank booster/moderate, Advanced/tough, Must-do last 5 years, Top numericals; DPPs, notes; year trend chart (easy/moderate/tough per year); topic table (topic × E/M/T/total) with period filter.

### Question list
- Tabs All PYQs / Topic-wise PYQs (topic rows with counts and a MUST DO tag; syllabus filter As per syllabus / Removed / Reduced / All).
- Practise chapter; Take chapter test.
- Chips: filter panel, Hide attempted toggle, Video solution, Years, Attempt status, Difficulty, and format chips with counts (Diagram based, Graph based, Two statement, Assertion & reason, Multiple statement, Match the list).
- Filter & sorting panel: Sort (year new→old, old→new, last practised new→old, old→new); Difficulty (easy, medium, tough); Question type (single correct, multiple correct, numerical); Question format (diagram, graph, two statement, assertion & reason, multiple statement, match the list, sequence/order, experiment, table, odd one out, paragraph); Evaluation status (correct, incorrect, partially correct, unattempted); Years (last year, 3, 5, 10, then each year).
- Rows: number, question preview (3 lines), paper and shift, video icon.
- Bottom bar: Test history, Analysis, Bookmarks, Mistakes.
- Create your own test: from All / Incorrect / Unattempted / Bookmarked (with counts); number of questions (select all); duration with recommended time; years; preview (questions, minutes, chapter); Generate test.
- My Mistakes: year chips, count, Old↔New sort, same rows.

### Question screen
- Top: back, "Exam >> Chapter", settings. Row: Q number, video icon, timer, bookmark. Paper and shift.
- Question; options 2×2 (or a numeric box labelled "Numerical").
- After checking: your answer marked right/wrong, "x% got it correct", correct answer; tabs Official solution | Solutions by others; button to students' solutions; bottom bar Previous / Solve again / Next.
- Students' solutions: "Add your own solution"; sort Most appreciated / Newest; cards with name, date, Pin, ⋯ (report), photo or text answer collapsed with "Tap to view full answer", Appreciate count, dislike, share.
- Settings: show hint; always show my note; solution mode (open attempted questions on the solution); start timer automatically; play sounds; don't show the correct answer immediately (only right/wrong); text size Small/Medium/Large/Extra large; show other students' performance (which option others picked).
