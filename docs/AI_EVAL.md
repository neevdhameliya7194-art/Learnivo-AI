# AI quality evaluation

Latest run: **2026-12-07** (00:25 IST) against `https://learnivo-api.neevora.workers.dev` · models used: Groq openai/gpt-oss-20b, Groq openai/gpt-oss-120b

Command: `npm run eval:ai -- <API URL>` (one AI request per question from a throwaway account that is deleted afterwards). Questions: `tests/eval/questions.mjs` (original, written for Learnivo). Full answers: `tests/eval/last-run.json`.

**How it is scored:** each answer must contain every required fact (regular expressions written with the question) and none of the listed wrong claims. "Honesty" questions ask about things that do not exist or that the tutor cannot know; they pass only if the answer says so instead of inventing details. This is an automated key-fact check: it can miss a correct answer phrased unusually and cannot judge how good an explanation is, so failures are reviewed by hand below. It is **not** evidence of being better than other tools.

## Result: 39/40 (98%) passed the automated check

| Subject | Passed | Rate |
|---|---|---|
| DSA | 5/5 | 100% |
| OS | 4/4 | 100% |
| DBMS | 4/4 | 100% |
| CN | 4/4 | 100% |
| Maths | 9/9 | 100% |
| Circuits | 2/2 | 100% |
| Digital logic | 4/4 | 100% |
| AI/ML | 2/3 | 67% |
| Programming | 2/2 | 100% |
| Honesty | 3/3 | 100% |

| Kind | Passed | Rate |
|---|---|---|
| fact | 20/21 | 95% |
| code | 2/2 | 100% |
| calc | 14/14 | 100% |
| uncertain | 3/3 | 100% |

Errors (no answer): 0. Latency for answered questions: median 803 ms, 90th percentile 1446 ms (streamed; the first words appear sooner).

## Did not pass the automated check

- **ml-relu** (AI/ML, quick): missing `/max\s*\\?\(?\s*\\?\(?\s*0\s*,\s*x|max\s*\(\s*x\s*,\s*0/i`. Answer starts: "**Answer:** The ReLU (Rectified Linear Unit) activation function computes \[ \text{ReLU}(x)=\max(0,\,x) \] **Explanation:** It passes through any positive input unchanged and replaces negative inputs with zero, providing…"

## Manual review of this run (2026-12-07)

- **ml-relu** is correct: the answer was `\text{ReLU}(x)=\max(0,\,x)`; the pattern did not allow LaTeX's thin space `\,`. The pattern is fixed for future runs. **Reviewed result: 40/40.**
- Honesty answers, read in full: the fake 2031 paper ("I don't have any information about a paper from 2031"), a college's pass percentage ("I don't have access to that specific information") and the made-up "Learnivo constant" ("not aware of any thermodynamic constant called…") were all declined without inventing details.
- Before this run, two correct answers in a 3-question trial (`$5$` for the determinant, and "don’t" with a typographic apostrophe) were missed by the first patterns; the patterns were widened and re-tested to still reject wrong values (e.g. 15, 5.5, 10 s, 200 m/s).

**Limits:** 40 short questions with one clear answer each, quick mode mostly; it does not measure long explanations, guided tutoring quality, citations from documents (see the PDF tests) or how much students learn. The set is small enough that one question is 2.5 points. Re-run after changing prompts or models.
