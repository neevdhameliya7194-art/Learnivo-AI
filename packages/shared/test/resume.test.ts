import { describe, expect, it } from 'vitest';
import { acceptResumeReview, checkResume, honestRewrites, matchKeywords, redactResume, resumeOverall, resumeStatements, sectionOf } from '../src/resume';

const GOOD = `Asha Verma
asha.verma@example.com | +91 98765 43210 | linkedin.com/in/asha-verma | github.com/ashav

EDUCATION
B.Tech Computer Science, ABC Institute of Technology, 2023 - 2027, CGPA 8.7

SKILLS
Java, Python, SQL, React, Node.js, Git, Docker

PROJECTS
Timetable Planner (React, Node.js, PostgreSQL) 2025
- Built a timetable web app used by 120 students across 3 departments
- Reduced clash-detection time from 4 s to 300 ms by indexing 20,000 slot records
- Designed a REST API with 14 endpoints and wrote 60 unit tests with Jest

EXPERIENCE
Software Intern, Example Labs, May 2025 - July 2025
- Implemented a CSV import that cut manual data entry by 5 hours a week
- Fixed 23 bugs in the billing module and documented the release process

ACHIEVEMENTS
- Ranked 4th of 180 teams in a 24-hour college hackathon
`;

const WEAK = `Rahul
Objective: I am a hardworking team player and quick learner looking for my dream job.

Projects
Library system
- Responsible for the backend of the project
- Worked on various modules like login etc.
- I helped with testing of my team's code
- Was part of a team that made a website for the college fest and did many different things in it over several weeks including design and coding and testing and deployment and documentation as well as presentation

Date of Birth: 01/01/2005
Father's Name: Mr X
Declaration: I hereby declare that the above is true.
`;

describe('redactResume', () => {
  it('removes the name line, email, phone and links but keeps dates and marks', () => {
    const r = redactResume(GOOD);
    expect(r.removed).toEqual({ name: true, emails: 1, phones: 1, links: 2 });
    expect(r.text.startsWith('[name]\n[email] | [phone] | [LinkedIn link] | [GitHub link]')).toBe(true);
    expect(r.text).toContain('2023 - 2027, CGPA 8.7');
    expect(r.text).toContain('May 2025 - July 2025');
    expect(r.text).toContain('20,000 slot records');
    expect(r.text).not.toMatch(/asha|98765/i);
  });
  it('handles other phone shapes and does not treat a heading as a name', () => {
    expect(redactResume('Call 9876543210 or (022) 2765-4321 or +1 415 555 2671').removed.phones).toBe(3);
    expect(redactResume('2019-2023 9.1 CGPA, roll 12345').removed.phones).toBe(0);
    expect(redactResume('EDUCATION\nB.Tech').removed.name).toBe(false);
    expect(redactResume('See https://asha.dev/work (portfolio)').text).toBe('See [link] (portfolio)');
  });
});

describe('checkResume', () => {
  it('passes a solid fresher resume on every check', () => {
    const c = checkResume(GOOD);
    expect(c.findings.filter((f) => f.level !== 'good').map((f) => f.id)).toEqual(['length']);
    expect(c.sections).toMatchObject({ education: true, skills: true, projects: true, experience: true, achievements: true });
    expect(c.statements).toHaveLength(6);
    expect(c.total).toBe(12);
  });
  it('flags the usual problems, most serious first, with the lines that caused them', () => {
    const c = checkResume(WEAK);
    const by = Object.fromEntries(c.findings.map((f) => [f.id, f]));
    expect(by.length!.level).toBe('fix');
    expect(by.contact!.detail).toMatch(/email address or a phone number/);
    expect(by.sections!.detail).toMatch(/Education, Skills/);
    expect(by.verbs!.level).toBe('improve');
    expect(by.verbs!.examples![0]).toMatch(/Responsible for/);
    expect(by.numbers!.level).toBe('improve');
    expect(by.weak!.examples!.length).toBe(3);
    expect(by.pronouns!.level).toBe('improve');
    expect(by.long!.level).toBe('improve');
    expect(by.cliches!.detail).toMatch(/hardworking, team player, quick learner/);
    expect(by.personal!.detail).toMatch(/date of birth, father's name, a declaration/);
    expect(c.findings[0]!.level).toBe('fix');
    expect(c.findings.at(-1)!.level).not.toBe('fix');
    expect(c.passed).toBeLessThan(3);
  });
  it('is deterministic and copes with text that lost its bullet marks', () => {
    expect(checkResume(GOOD)).toEqual(checkResume(GOOD));
    const noBullets = GOOD.replace(/^- /gm, '');
    expect(resumeStatements(noBullets).length).toBeGreaterThanOrEqual(5);
    expect(checkResume('short').findings.find((f) => f.id === 'verbs')!.level).toBe('fix');
  });
  it('recognises headings only when they stand alone', () => {
    expect(sectionOf('TECHNICAL SKILLS:')).toBe('skills');
    expect(sectionOf('## Work Experience')).toBe('experience');
    expect(sectionOf('Positions of Responsibility')).toBe('achievements');
    expect(sectionOf('Built projects for the education department, with new skills.')).toBeNull();
  });
});

describe('matchKeywords', () => {
  it('compares the skills a job description names with the resume', () => {
    const job = 'We need Java, Spring Boot, SQL, AWS, Docker and strong problem-solving. Knowledge of microservices and CI/CD is a plus. You will go to client sites.';
    const m = matchKeywords(GOOD, job)!;
    expect(m.matched).toEqual(['Java', 'SQL', 'Docker']);
    expect(m.missing).toEqual(['Spring Boot', 'AWS', 'CI/CD', 'Microservices', 'Problem solving']);
  });
  it('knows other spellings and avoids look-alikes', () => {
    expect(matchKeywords('Used k8s, Postgres and nodejs; wrote C++.', 'Kubernetes, PostgreSQL, Node.js, C++, C#')).toEqual({ matched: ['C++', 'Node.js', 'PostgreSQL', 'Kubernetes'], missing: ['C#'] });
    expect(matchKeywords('JavaScript only', 'Java developer')!.missing).toEqual(['Java']);
    expect(matchKeywords(GOOD, 'A friendly office with free lunch.')).toBeNull();
  });
});

describe('AI review rules', () => {
  const scores = (['impact', 'clarity', 'relevance', 'structure'] as const).map((id, i) => ({ id, score: 2 + (i % 2) * 2, comment: 'Fine.' }));
  it('needs every score once and labels the average', () => {
    const r = { scores, rewrites: [], topFixes: ['x fix'], strengths: [], summary: 'A fair start overall.' };
    expect(acceptResumeReview(r)).toBe(true);
    expect(acceptResumeReview({ ...r, scores: [scores[0]!, scores[0]!, scores[2]!, scores[3]!] })).toBe(false);
    expect(resumeOverall(r)).toEqual({ score: 3, label: 'Needs clearer, stronger points' });
  });
  it('keeps only rewrites of real lines that add no invented numbers', () => {
    const why = 'Stronger verb.';
    const kept = honestRewrites(
      [
        { before: '- Responsible for the backend of the project', after: 'Built the backend of a library system in [language/framework], serving [X] users', why },
        { before: 'Worked on various modules like login etc.', after: 'Implemented login for 5,000 users, improving speed by 40%', why },
        { before: 'Led a team of ten engineers at Google', after: 'Directed ten engineers', why },
        { before: 'Responsible for the backend of the project', after: 'Responsible for the backend of the project.', why },
        { before: "I helped with testing of my team's code", after: 'Tested team code with Selenium and Docker', why },
        { before: 'Projects\nLibrary system', after: 'Projects: Library system', why },
      ],
      WEAK,
    );
    expect(kept).toHaveLength(1);
    expect(kept[0]!.after).toContain('[X] users');
  });
});
