/**
 * Starting structures for a new note (ADR-150). Original wording; the lab record follows the
 * section order most Indian engineering lab manuals use. Headings and **bold** terms also make
 * these notes work well with the formula sheet and fill-in-the-blank cards.
 */
export interface NoteTemplate {
  id: string;
  label: string;
  body: string;
}

export const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: 'lecture',
    label: 'Lecture notes',
    body: `# Topic

## Key ideas
-

## Definitions
- **Term**: meaning

## Formulas
-

## Example


## Questions to ask
- `,
  },
  {
    id: 'cornell',
    label: 'Cornell notes',
    body: `# Topic

## Cues (questions and key words)
-

## Notes
-

## Summary (in my own words)
`,
  },
  {
    id: 'lab',
    label: 'Lab record',
    body: `# Experiment No. : Title

## Aim
To

## Apparatus / software
-

## Theory


## Procedure
1.

## Observations
| Reading | Value | Unit |
|---|---|---|
| 1 |  |  |

## Calculations


## Result


## Viva questions
- `,
  },
  {
    id: 'problem',
    label: 'Problem & solution',
    body: `# Problem

## Given
-

## To find
-

## Assumptions
-

## Solution
1.

## Answer (with units)


## Check
- `,
  },
  {
    id: 'code',
    label: 'Program',
    body: `# Program: Title

## Aim


## Algorithm
1.

## Code
\`\`\`python

\`\`\`

## Complexity
- Time: O()
- Space: O()

## Test cases
| Input | Expected output | Passed? |
|---|---|---|
|  |  |  |`,
  },
];
