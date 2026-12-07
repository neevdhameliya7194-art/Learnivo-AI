/**
 * Resume review (Placement Prep). The checklist and the job-description keyword comparison run on
 * the device. The optional AI review is one request; contact details are removed before sending.
 */
import { type AiResumeReview, applyRewrite, contentHash, honestRewrites, redactResume, RESUME_LIMITS, type ResumeReviewRequest } from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import type { ResumeRec } from '@/types/models';
import { nowIso, uuid } from '@/utils/ids';
import { ApiError, postJson } from './api';
import { logSession } from './learning';

export class ResumeError extends Error {}

export function getResume(id: string): ResumeRec | undefined {
  return live(getState().data.resumes).find((r) => r.id === id);
}

function must(id: string): ResumeRec {
  const rec = getResume(id);
  if (!rec) throw new ResumeError('This resume was not found.');
  return rec;
}

function cleanText(text: string): string {
  const t = text.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (t.length < RESUME_LIMITS.minChars) throw new ResumeError(`Paste the full text of your resume (at least ${RESUME_LIMITS.minChars} characters; this has ${t.length}).`);
  if (t.length > RESUME_LIMITS.textChars) throw new ResumeError(`That is ${t.length.toLocaleString('en-IN')} characters. A resume should fit in ${RESUME_LIMITS.textChars.toLocaleString('en-IN')}; paste only the resume.`);
  return t;
}

export function createResume(opts: { text: string; role?: string; title?: string }): ResumeRec {
  const role = opts.role?.trim().slice(0, RESUME_LIMITS.roleChars) || null;
  return getState().create('resumes', { title: opts.title?.trim().slice(0, 80) || (role ? `Resume for ${role}` : 'My resume'), text: cleanText(opts.text), role, job: null, review: null });
}

export function updateResume(id: string, patch: { text?: string; role?: string | null; job?: string | null; title?: string }): ResumeRec {
  must(id);
  const next: Partial<ResumeRec> = {};
  if (patch.text !== undefined) next.text = cleanText(patch.text);
  if (patch.role !== undefined) next.role = patch.role?.trim().slice(0, RESUME_LIMITS.roleChars) || null;
  if (patch.job !== undefined) next.job = patch.job?.trim().slice(0, RESUME_LIMITS.jobChars) || null;
  if (patch.title !== undefined && patch.title.trim()) next.title = patch.title.trim().slice(0, 80);
  return getState().update('resumes', id, next)!;
}

export function deleteResume(id: string): void {
  getState().remove('resumes', id);
}

/** True when the resume text has changed since the AI review was written. */
export function reviewIsStale(rec: ResumeRec): boolean {
  return !!rec.review && rec.review.textHash !== contentHash(rec.text);
}

/** Asks the AI for a review. Contact details are removed first; dishonest rewrites are dropped. */
export async function reviewResume(id: string, signal?: AbortSignal): Promise<ResumeRec> {
  const rec = must(id);
  const sentText = redactResume(rec.text).text;
  const body: ResumeReviewRequest = { requestId: uuid(), text: sentText, ...(rec.role ? { role: rec.role } : {}), ...(rec.job ? { job: rec.job } : {}) };
  let res: { data: AiResumeReview; meta: { provider: string } };
  try {
    res = await postJson<{ data: AiResumeReview; meta: { provider: string } }>('/api/ai/resume', body, signal, 90_000);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'network_error') throw new ApiError('The AI review needs an internet connection. The checklist above works offline.', e.code, e.status);
    if (e instanceof ApiError && e.code === 'no_private_provider') throw new ApiError('No AI service approved for private material is set up on this server, so nothing was sent.', e.code, e.status);
    throw e;
  }
  const fresh = must(id);
  const saved = getState().update('resumes', id, {
    review: { ...res.data, rewrites: honestRewrites(res.data.rewrites, sentText), provider: res.meta.provider, at: nowIso(), textHash: contentHash(fresh.text), applied: [] },
  })!;
  logSession('placement', 10);
  return saved;
}

/** Puts a suggested line into the resume in place of the old one. False when the old line is no longer there. */
export function acceptRewrite(id: string, index: number): boolean {
  const rec = must(id);
  const r = rec.review?.rewrites[index];
  if (!rec.review || !r) return false;
  const text = applyRewrite(rec.text, r.before, r.after);
  if (text === null) return false;
  getState().update('resumes', id, { text, review: { ...rec.review, applied: [...new Set([...(rec.review.applied ?? []), index])] } });
  return true;
}
