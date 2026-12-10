/**
 * Questions the app itself sends to the tutor. The tutor screen sends a `?q=` question
 * automatically only when it was handed over here first; a `?q=` that arrives in a link
 * from outside (website URL or learnivo:// link) only fills the message box, so a link
 * someone sends can't spend the student's AI allowance or plant an answer in their history
 * (security review 2026-12-10).
 */
const trusted = new Set<string>();

/** Marks a question as asked by the student inside the app. Call just before opening the tutor. */
export function trustTutorQuestion(q: string): string {
  trusted.add(q.trim());
  return q;
}

/** True once for a question marked by trustTutorQuestion. */
export function takeTrustedQuestion(q: string): boolean {
  return trusted.delete(q.trim());
}
