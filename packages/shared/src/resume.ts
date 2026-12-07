/**
 * Resume review (Placement Prep).
 *
 * Two layers:
 * 1. A deterministic checklist that runs on the device with no AI and no internet: length,
 *    sections, contact details, action verbs, measurable results, weak phrases and so on, plus
 *    a keyword comparison against a pasted job description.
 * 2. An optional AI review (one request): four scores, rewrites of weak lines and top fixes.
 *
 * Privacy: contact details (name line, email, phone, links) are removed from the text before it
 * leaves the device, and the server removes them again. Honesty: an AI rewrite is kept only when
 * its "before" line really is in the resume and its "after" adds no number the resume lacks.
 */
import { z } from 'zod';

export const RESUME_LIMITS = {
  minChars: 300,
  textChars: 12_000,
  roleChars: 120,
  jobChars: 4000,
  rewrites: 6,
} as const;

/* ------------------------------------------------------------------ redaction */

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const HAS_EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const URL = /\b(?:https?:\/\/|www\.)[^\s<>()]+|\b(?:linkedin\.com|github\.com|gitlab\.com|leetcode\.com|hackerrank\.com|codechef\.com|codeforces\.com|kaggle\.com|behance\.net)\/[^\s<>()]*/gi;
// One optional separator between digit groups, so "2021 - 2025" and "9.1" are never joined.
const PHONE = /\+?\(?\d[\d()]*(?:[ -][\d()]+){0,4}/g;
const YEAR_RANGE = /^(?:19|20)\d{2}[ -](?:19|20)\d{2}$/;

export interface Redaction {
  text: string;
  removed: { name: boolean; emails: number; phones: number; links: number };
}

function linkLabel(url: string): string {
  const u = url.toLowerCase();
  if (u.includes('linkedin.')) return '[LinkedIn link]';
  if (u.includes('github.') || u.includes('gitlab.')) return '[GitHub link]';
  if (/leetcode|hackerrank|codechef|codeforces|kaggle/.test(u)) return '[coding profile link]';
  return '[link]';
}

/** Removes the name line, emails, phone numbers and links, keeping a label so structure stays visible. */
export function redactResume(input: string): Redaction {
  const removed = { name: false, emails: 0, phones: 0, links: 0 };
  let text = input.replace(/\r\n?/g, '\n');
  text = text.replace(EMAIL, () => {
    removed.emails += 1;
    return '[email]';
  });
  text = text.replace(URL, (m) => {
    removed.links += 1;
    return linkLabel(m);
  });
  text = text.replace(PHONE, (m) => {
    const digits = m.replace(/\D/g, '').length;
    if (digits < 10 || digits > 13 || YEAR_RANGE.test(m.trim())) return m;
    removed.phones += 1;
    return '[phone]';
  });
  // The first non-empty line of a resume is nearly always the name: 1-4 words, letters only.
  const lines = text.split('\n');
  const i = lines.findIndex((l) => l.trim());
  if (i >= 0) {
    const first = lines[i]!.trim();
    if (/^[\p{L}][\p{L}.'’-]*(?: [\p{L}][\p{L}.'’-]*){0,3}$/u.test(first) && !sectionOf(first)) {
      lines[i] = '[name]';
      removed.name = true;
    }
  }
  return { text: lines.join('\n'), removed };
}

/* ------------------------------------------------------------------ checklist */

export const RESUME_SECTIONS = [
  { id: 'education', name: 'Education', re: /\b(education|academics?|academic (?:background|details|qualifications?)|qualifications?)\b/i },
  { id: 'skills', name: 'Skills', re: /\b(skills?|technologies|tech stack|technical proficiency|tools)\b/i },
  { id: 'projects', name: 'Projects', re: /\bprojects?\b/i },
  { id: 'experience', name: 'Experience or internships', re: /\b(experience|internships?|employment|work history|training)\b/i },
  { id: 'achievements', name: 'Achievements or activities', re: /\b(achievements?|awards?|certifications?|certificates|honou?rs|extra.?curriculars?|co.?curriculars?|activities|positions? of responsibility|leadership|publications?|hackathons?)\b/i },
  { id: 'summary', name: 'Summary', re: /\b(summary|objective|profile|about me)\b/i },
] as const;
export type ResumeSectionId = (typeof RESUME_SECTIONS)[number]['id'];

/** The section a line is a heading for: a short line (up to 5 words, no sentence punctuation) naming it. */
export function sectionOf(line: string): ResumeSectionId | null {
  const t = line.replace(/^[\s#*•\-–—_=|]+|[\s:*#\-–—_=|]+$/g, '');
  if (!t || t.length > 45 || t.split(/\s+/).length > 5 || /[.,;!?]/.test(t)) return null;
  return RESUME_SECTIONS.find((s) => s.re.test(t))?.id ?? null;
}

const BULLET = /^\s*(?:[-•*–—▪◦●○·➢➤►‣⁃]|\(?\d{1,2}[.)])\s+/;

const ACTION_VERBS = new Set(
  `achieved added analysed analyzed architected automated benchmarked boosted built collaborated compiled completed conducted configured contributed coordinated created cut debugged decreased delivered deployed designed developed devised diagnosed directed documented drove earned eliminated engineered enhanced established evaluated executed expanded extended fixed formulated founded generated guided headed identified implemented improved increased initiated integrated introduced investigated launched led maintained managed mentored migrated modelled modeled monitored optimised optimized organised organized overhauled performed pioneered planned presented prevented produced programmed proposed prototyped published raised ranked rebuilt reduced refactored released researched resolved restructured reviewed revamped scaled scored secured shipped simplified simulated solved spearheaded standardised standardized streamlined strengthened taught tested trained translated tuned upgraded validated visualised visualized won wrote`.split(
    ' ',
  ),
);

const WEAK_PHRASES = [/\bresponsible for\b/i, /\bworked on\b/i, /\bhelped (?:with|in|to|out)\b/i, /\binvolved in\b/i, /\bparticipated in\b/i, /\bduties included\b/i, /\bassisted (?:with|in)\b/i, /\bwas part of\b/i, /\bgot (?:to|a chance)\b/i, /\betc\.?(?:\s|$)/i, /\bvarious\b/i];
const CLICHES = /\b(hard[- ]?working|team player|quick learner|fast learner|passionate|detail[- ]oriented|self[- ]motivated|go[- ]getter|results?[- ]driven|think outside the box|dynamic individual|synerg\w+|highly motivated|punctual|sincere)\b/gi;
const PERSONAL = [
  { re: /\b(date of birth|d\.?o\.?b\.?)\b/i, name: 'date of birth' },
  { re: /\bfather'?s?(?:’s)? name\b/i, name: "father's name" },
  { re: /\bmother'?s?(?:’s)? name\b/i, name: "mother's name" },
  { re: /\bmarital status\b/i, name: 'marital status' },
  { re: /\breligion\b/i, name: 'religion' },
  { re: /\b(nationality|caste|category)\s*[:\-–]/i, name: 'nationality or category' },
  { re: /\b(gender|sex)\s*[:\-–]/i, name: 'gender' },
  { re: /\bi (?:hereby )?declare\b|\bdeclaration\b/i, name: 'a declaration' },
  { re: /\b(aadhaar|aadhar|pan (?:card|no|number)|passport (?:no|number))\b/i, name: 'an ID number' },
];

export interface ResumeFinding {
  id: 'length' | 'contact' | 'links' | 'sections' | 'verbs' | 'numbers' | 'weak' | 'pronouns' | 'long' | 'cliches' | 'dates' | 'personal';
  /** fix = likely to cost a shortlist; improve = worth changing; good = passes. */
  level: 'fix' | 'improve' | 'good';
  title: string;
  detail: string;
  /** Lines from the resume that triggered it (at most 3). */
  examples?: string[];
}

export interface ResumeCheck {
  words: number;
  /** Lines that describe work: bullets, or longer lines when the text has no bullet marks. */
  statements: string[];
  sections: Record<ResumeSectionId, boolean>;
  findings: ResumeFinding[];
  passed: number;
  total: number;
}

const clip = (s: string, n = 140) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const firstWord = (s: string) => (s.match(/[A-Za-z]+/)?.[0] ?? '').toLowerCase();

/** The lines that describe what the student did. */
export function resumeStatements(text: string): string[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trimEnd());
  const bullets = lines.filter((l) => BULLET.test(l)).map((l) => l.replace(BULLET, '').trim()).filter((l) => l.split(/\s+/).length >= 4);
  if (bullets.length >= 3) return bullets;
  // No bullet marks survived (common after copying from a PDF): use the longer non-heading lines.
  return lines.map((l) => l.trim()).filter((l) => l.split(/\s+/).length >= 8 && !sectionOf(l) && !HAS_EMAIL.test(l));
}

/** The checklist. Pure and deterministic: the same text always gives the same result. */
export function checkResume(input: string): ResumeCheck {
  const text = input.replace(/\r\n?/g, '\n');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const words = text.split(/\s+/).filter(Boolean).length;
  const statements = resumeStatements(text);
  const sections = Object.fromEntries(RESUME_SECTIONS.map((s) => [s.id, false])) as Record<ResumeSectionId, boolean>;
  for (const l of lines) {
    const s = sectionOf(l);
    if (s) sections[s] = true;
  }
  const findings: ResumeFinding[] = [];
  const add = (f: ResumeFinding) => findings.push(f);

  // 1. Length
  if (words < 150) add({ id: 'length', level: 'fix', title: 'Too short', detail: `About ${words} words. A fresher resume usually needs 250-600 words to show projects, skills and education properly.` });
  else if (words > 900) add({ id: 'length', level: 'fix', title: 'Too long', detail: `About ${words} words, which is likely two pages or more. Campus recruiters skim for seconds: keep it to one page (roughly 600 words or fewer).` });
  else if (words > 650) add({ id: 'length', level: 'improve', title: 'Probably over one page', detail: `About ${words} words. Trim older or weaker points so it fits one page.` });
  else add({ id: 'length', level: 'good', title: 'Good length', detail: `About ${words} words, which fits one page.` });

  // 2. Contact details
  const hasEmail = HAS_EMAIL.test(text);
  const hasPhone = (text.match(PHONE) ?? []).some((m) => {
    const d = m.replace(/\D/g, '').length;
    return d >= 10 && d <= 13 && !YEAR_RANGE.test(m.trim());
  });
  const missingContact = [!hasEmail && 'an email address', !hasPhone && 'a phone number'].filter(Boolean) as string[];
  if (missingContact.length) add({ id: 'contact', level: 'fix', title: 'Contact details missing', detail: `No ${missingContact.join(' or ')} found. Put them on the top line so a recruiter can reach you.` });
  else add({ id: 'contact', level: 'good', title: 'Contact details present', detail: 'Email and phone number found.' });

  // 3. Profile links
  const hasLinkedIn = /linkedin/i.test(text);
  const hasCode = /github|gitlab|leetcode|hackerrank|codechef|codeforces|kaggle|portfolio|behance/i.test(text);
  if (hasLinkedIn && hasCode) add({ id: 'links', level: 'good', title: 'Profile links present', detail: 'LinkedIn and a code or portfolio link found.' });
  else add({ id: 'links', level: 'improve', title: 'Add profile links', detail: `No ${[!hasLinkedIn && 'LinkedIn', !hasCode && 'GitHub or portfolio'].filter(Boolean).join(' or ')} link found. Links let a recruiter see your work; make sure the profiles are tidy first.` });

  // 4. Sections
  const missing = [!sections.education && 'Education', !sections.skills && 'Skills', !(sections.projects || sections.experience) && 'Projects or Experience'].filter(Boolean) as string[];
  if (missing.length) add({ id: 'sections', level: 'fix', title: 'Standard sections missing', detail: `No clear heading for: ${missing.join(', ')}. Use plain headings on their own line; screening software looks for them.` });
  else add({ id: 'sections', level: 'good', title: 'Standard sections present', detail: 'Education, skills and projects or experience each have a clear heading.' });

  if (statements.length >= 3) {
    // 5. Action verbs
    const noVerb = statements.filter((s) => !ACTION_VERBS.has(firstWord(s)));
    const share = 1 - noVerb.length / statements.length;
    if (share >= 0.6) add({ id: 'verbs', level: 'good', title: 'Points start with action verbs', detail: `${Math.round(share * 100)}% of your points open with a strong verb such as Built, Designed or Reduced.` });
    else add({ id: 'verbs', level: 'improve', title: 'Start points with action verbs', detail: `Only ${Math.round(share * 100)}% of your points open with a strong verb. Begin with what you did: Built, Designed, Implemented, Reduced, Led.`, examples: noVerb.slice(0, 3).map((s) => clip(s)) });

    // 6. Measurable results
    const withNumber = statements.filter((s) => /\d/.test(s)).length;
    const numShare = withNumber / statements.length;
    if (numShare >= 0.3) add({ id: 'numbers', level: 'good', title: 'Results are measured', detail: `${withNumber} of ${statements.length} points include a number.` });
    else add({ id: 'numbers', level: 'improve', title: 'Add measurable results', detail: `Only ${withNumber} of ${statements.length} points include a number. Where you truly know it, add scale or effect: users, records, accuracy, time saved, team size, rank. Never invent a figure.`, examples: statements.filter((s) => !/\d/.test(s)).slice(0, 2).map((s) => clip(s)) });

    // 9. Long points
    const long = statements.filter((s) => s.split(/\s+/).length > 32);
    if (long.length) add({ id: 'long', level: 'improve', title: 'Shorten long points', detail: `${long.length} point${long.length === 1 ? ' is' : 's are'} over 32 words. Aim for one or two lines each: action, what you used, result.`, examples: long.slice(0, 2).map((s) => clip(s)) });
    else add({ id: 'long', level: 'good', title: 'Points are concise', detail: 'No point runs past about two lines.' });
  } else {
    add({ id: 'verbs', level: 'fix', title: 'Describe your work in bullet points', detail: 'Fewer than three points describing what you did were found. Under each project or internship, add 2-4 bullet points: what you built, the tools you used and the result.' });
  }

  // 7. Weak phrases
  const weak = lines.filter((l) => WEAK_PHRASES.some((re) => re.test(l)));
  if (weak.length) add({ id: 'weak', level: 'improve', title: 'Replace vague phrases', detail: 'Phrases such as "responsible for", "worked on", "helped with", "various" and "etc." hide what you actually did. Say the specific thing you built or changed.', examples: weak.slice(0, 3).map((s) => clip(s.replace(BULLET, ''))) });
  else add({ id: 'weak', level: 'good', title: 'No vague phrases', detail: 'No "responsible for", "worked on" or similar filler found.' });

  // 8. First person
  const pronouns = (text.match(/\b(?:I|I'm|I’ve|I've|[Mm]y|[Mm]yself|[Ww]e|[Oo]ur)\b/g) ?? []).length;
  if (pronouns >= 2) add({ id: 'pronouns', level: 'improve', title: 'Drop "I", "my" and "we"', detail: `Found ${pronouns} first-person words. Resume points read better without them: "Built a…" rather than "I built a…".` });
  else add({ id: 'pronouns', level: 'good', title: 'No first-person wording', detail: 'Points are written without "I" or "my".' });

  // 10. Clichés
  const cliches = [...new Set((text.match(CLICHES) ?? []).map((m) => m.toLowerCase()))];
  if (cliches.length) add({ id: 'cliches', level: 'improve', title: 'Show it instead of claiming it', detail: `Found: ${cliches.slice(0, 5).join(', ')}. Anyone can write these. Replace them with a point that proves the quality.` });
  else add({ id: 'cliches', level: 'good', title: 'No empty claims', detail: 'No overused words such as "hardworking" or "team player".' });

  // 11. Dates
  const years = new Set(text.match(/\b(?:19|20)\d{2}\b/g) ?? []);
  if (years.size >= 2) add({ id: 'dates', level: 'good', title: 'Dates present', detail: 'Years are shown for your education or work.' });
  else add({ id: 'dates', level: 'improve', title: 'Add dates', detail: 'Few or no years found. Show the years for your degree, internships and main projects.' });

  // 12. Personal details that are not needed
  const personal = PERSONAL.filter((p) => p.re.test(text)).map((p) => p.name);
  if (personal.length) add({ id: 'personal', level: 'improve', title: 'Remove personal details', detail: `Found ${personal.join(', ')}. Recruiters do not need these, they take space and they can lead to bias. Keep name, email, phone, city and links.` });
  else add({ id: 'personal', level: 'good', title: 'No unnecessary personal details', detail: 'No date of birth, family details or declaration found.' });

  const order = { fix: 0, improve: 1, good: 2 } as const;
  findings.sort((a, b) => order[a.level] - order[b.level]);
  return { words, statements, sections, findings, passed: findings.filter((f) => f.level === 'good').length, total: findings.length };
}

/* ------------------------------------------------------------------ job-description keywords */

/** Skill names recruiters and screening software search for; each with other spellings. */
const SKILLS: [string, ...string[]][] = [
  ['Java'], ['Python'], ['C++', 'cpp'], ['C#', 'c sharp'], ['JavaScript', 'js'], ['TypeScript', 'ts'], ['Go', 'golang'], ['Rust'], ['Kotlin'], ['Swift'], ['PHP'], ['Ruby'], ['Scala'], ['MATLAB'], ['Dart'],
  ['HTML'], ['CSS'], ['React', 'react.js', 'reactjs'], ['Angular'], ['Vue', 'vue.js'], ['Next.js', 'nextjs'], ['Node.js', 'nodejs', 'node'], ['Express', 'express.js'], ['Django'], ['Flask'], ['FastAPI'], ['Spring Boot', 'spring'], ['.NET', 'dotnet', 'asp.net'], ['Laravel'], ['Tailwind'], ['Bootstrap'], ['jQuery'],
  ['React Native'], ['Flutter'], ['Android'], ['iOS'],
  ['SQL'], ['MySQL'], ['PostgreSQL', 'postgres'], ['MongoDB', 'mongo'], ['Redis'], ['Oracle'], ['SQLite'], ['Firebase'], ['NoSQL'], ['Elasticsearch'],
  ['AWS', 'amazon web services'], ['Azure'], ['GCP', 'google cloud'], ['Docker'], ['Kubernetes', 'k8s'], ['Linux', 'unix'], ['Git', 'github', 'gitlab'], ['CI/CD', 'ci cd', 'continuous integration'], ['Jenkins'], ['Terraform'], ['Bash', 'shell scripting'],
  ['REST', 'rest api', 'restful'], ['GraphQL'], ['Microservices'], ['System design'], ['Kafka'], ['RabbitMQ'], ['gRPC'], ['OAuth'], ['JWT'], ['WebSockets', 'websocket'],
  ['Data structures', 'dsa'], ['Algorithms'], ['OOP', 'object oriented', 'object-oriented', 'oops'], ['DBMS', 'database management'], ['Operating systems'], ['Computer networks', 'networking'], ['TCP/IP'], ['Multithreading', 'concurrency'], ['Design patterns'],
  ['Machine learning', 'ml'], ['Deep learning'], ['NLP', 'natural language processing'], ['Computer vision'], ['TensorFlow'], ['PyTorch'], ['scikit-learn', 'sklearn'], ['Pandas'], ['NumPy'], ['LLM', 'large language model', 'generative ai', 'genai'], ['Data analysis', 'data analytics'], ['Statistics'], ['Spark'], ['Hadoop'], ['ETL'], ['Tableau'], ['Power BI'], ['Excel'],
  ['Unit testing', 'unit tests'], ['Testing', 'qa'], ['Selenium'], ['JUnit'], ['Jest'], ['Agile'], ['Scrum'], ['Jira'], ['Figma'], ['UI/UX', 'ux'],
  ['Embedded', 'embedded systems'], ['Verilog'], ['VHDL'], ['Arduino'], ['IoT'], ['PLC'], ['AutoCAD'], ['SolidWorks'], ['ANSYS'], ['Cybersecurity', 'security'], ['Cloud'], ['DevOps'], ['API', 'apis'],
  ['Communication'], ['Problem solving', 'problem-solving'], ['Teamwork', 'collaboration'], ['Leadership'],
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function mentions(text: string, term: string): boolean {
  // "Go" and other short names match only as a whole word in the original case, to avoid "go to".
  const short = term.length <= 2 || term === 'Go';
  const re = new RegExp(`(?<![A-Za-z0-9+#.])${escapeRe(term)}(?![A-Za-z0-9+#])`, short ? '' : 'i');
  return re.test(text);
}
const hasSkill = (text: string, names: readonly string[]) => names.some((n) => mentions(text, n));

/** The skills (from the list above) that a text names. */
export function skillsNamed(text: string): string[] {
  return SKILLS.filter((names) => hasSkill(text, names)).map((names) => names[0]);
}

export interface KeywordMatch {
  /** Skills the job description names that the resume also names. */
  matched: string[];
  /** Skills the job description names that the resume does not. */
  missing: string[];
}

/** Compares the skills named in a job description with those in the resume. Null when the description names none. */
export function matchKeywords(resume: string, job: string): KeywordMatch | null {
  const wanted = SKILLS.filter((names) => hasSkill(job, names));
  if (!wanted.length) return null;
  const matched: string[] = [];
  const missing: string[] = [];
  for (const names of wanted) (hasSkill(resume, names) ? matched : missing).push(names[0]);
  return { matched, missing };
}

/* ------------------------------------------------------------------ AI review */

export const ResumeReviewRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  /** Resume text with contact details already removed on the device. Untrusted. */
  text: z.string().min(RESUME_LIMITS.minChars).max(RESUME_LIMITS.textChars),
  /** Optional target, e.g. "SDE intern"; untrusted text. */
  role: z.string().max(RESUME_LIMITS.roleChars).optional(),
  /** Optional job description; untrusted text. */
  job: z.string().max(RESUME_LIMITS.jobChars).optional(),
});
export type ResumeReviewRequest = z.infer<typeof ResumeReviewRequestSchema>;

export const RESUME_SCORES = [
  { id: 'impact', name: 'Impact of the points' },
  { id: 'clarity', name: 'Clarity and wording' },
  { id: 'relevance', name: 'Relevance to the role' },
  { id: 'structure', name: 'Structure and order' },
] as const;
export type ResumeScoreId = (typeof RESUME_SCORES)[number]['id'];

export const AiResumeReviewSchema = z.object({
  scores: z.array(z.object({ id: z.enum(['impact', 'clarity', 'relevance', 'structure']), score: z.number().int().min(1).max(5), comment: z.string().min(3).max(400) })).length(RESUME_SCORES.length),
  rewrites: z.array(z.object({ before: z.string().min(5).max(500), after: z.string().min(5).max(500), why: z.string().min(3).max(300) })).max(RESUME_LIMITS.rewrites).default([]),
  topFixes: z.array(z.string().min(3).max(300)).min(1).max(5),
  strengths: z.array(z.string().min(3).max(300)).max(4).default([]),
  summary: z.string().min(10).max(800),
});
export type AiResumeReview = z.infer<typeof AiResumeReviewSchema>;

/** Every score exactly once. */
export function acceptResumeReview(r: AiResumeReview): boolean {
  return new Set(r.scores.map((s) => s.id)).size === RESUME_SCORES.length;
}

const squash = (s: string) => s.toLowerCase().replace(BULLET, '').replace(/[^a-z0-9%]+/g, ' ').trim();
const numbersIn = (s: string) => s.match(/\d+(?:\.\d+)?/g) ?? [];

/**
 * Keeps only rewrites that are honest: the "before" is one line that really is in the resume, the
 * rewrite changes it, and the "after" line adds no number and no skill name that the resume does
 * not contain (a rewrite may use a placeholder such as [X]% for the student to fill in).
 */
export function honestRewrites(rewrites: AiResumeReview['rewrites'], resume: string): AiResumeReview['rewrites'] {
  const hay = squash(resume.replace(/\s*\n\s*/g, ' '));
  const known = new Set(numbersIn(resume));
  const skills = new Set(skillsNamed(resume));
  return rewrites.filter((r) => {
    const before = squash(r.before);
    if (before.length < 8 || r.before.trim().includes('\n') || !hay.includes(before)) return false;
    if (squash(r.after) === before) return false;
    if (!skillsNamed(r.after).every((s) => skills.has(s))) return false;
    return numbersIn(r.after).every((n) => known.has(n));
  });
}

/**
 * Replaces the line a rewrite refers to, keeping its bullet mark and indent. Null when the line
 * cannot be found as one line (for example when a PDF wrapped it), so nothing is changed by guesswork.
 */
export function applyRewrite(text: string, before: string, after: string): string | null {
  const target = squash(before);
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const i = lines.findIndex((l) => squash(l) === target);
  if (i < 0 || !target) return null;
  const prefix = lines[i]!.match(BULLET)?.[0] ?? lines[i]!.match(/^\s*/)![0];
  lines[i] = prefix + after.replace(BULLET, '').trim();
  return lines.join('\n');
}

/** Average of the four scores (1-5) with a practice label; never a prediction of a shortlist. */
export function resumeOverall(r: Pick<AiResumeReview, 'scores'>): { score: number; label: string } {
  const score = Math.round((r.scores.reduce((n, s) => n + s.score, 0) / r.scores.length) * 10) / 10;
  const label = score >= 4.5 ? 'Strong; polish the details' : score >= 3.5 ? 'Good base, sharpen the points' : score >= 2.5 ? 'Needs clearer, stronger points' : 'Needs a rewrite of the main sections';
  return { score, label };
}
