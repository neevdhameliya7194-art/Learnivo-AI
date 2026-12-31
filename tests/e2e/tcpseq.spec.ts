import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The TCP sequence number lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('TCP sequence number lab: handshake, data, lost segment, fast retransmit, wrap-around, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cumulative duplicate');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 808');
  await page.getByTestId('lab-sequence').click();
  await expect(page).toHaveURL(/\/lab\/tcpseq$/);

  // The textbook numbers: seq 92 with 8 bytes, then seq 100 with 20 bytes.
  await expect(page.getByTestId('ts-answer')).toHaveText('2 segments carry 28 bytes numbered 92 to 119; the last data ACK is 120 and the client’s FIN has seq = 120. No segment is lost.');
  await expect(page.getByTestId('ts-phase')).toHaveText('Opening (three-way handshake): client to server, SYN');
  await expect(page.getByTestId('lab-note')).toHaveText('The client picks 91 as its first sequence number and sends SYN. A SYN carries no data but uses up one sequence number.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('The server picks 299 and acknowledges the SYN: ack = 91 + 1 = 92, the next byte it expects.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('ts-phase')).toHaveText('Data transfer: client to server, DATA');
  await expect(page.getByTestId('lab-note')).toHaveText('Segment 1 carries bytes 92 to 99 (8 bytes), so its seq is 92.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('The server has every byte up to 99: ack = 92 + 8 = 100.');
  await expect(page.getByTestId('ts-step-0')).toHaveText('Handshake: SYN seq = 91; SYN+ACK seq = 299, ack = 91 + 1 = 92; ACK seq = 92, ack = 299 + 1 = 300.');
  await expect(page.getByTestId('ts-step-4')).toHaveText('Close: FIN seq = 120, ACK ack = 121; FIN seq = 300, ACK ack = 301.');
  await expect(page.getByTestId('ts-step-5')).toHaveCount(0);
  await both(page, '/lab/tcpseq textbook', findings);

  // A lost segment with one duplicate ACK: the client has to wait for its timer.
  await page.getByTestId('ts-example-1').click();
  await expect(page.getByTestId('ts-answer')).toHaveText('3 segments carry 600 bytes numbered 1001 to 1600; the last data ACK is 1601 and the client’s FIN has seq = 1601. Segment 2 is lost once: the server repeats ack = 1101 1 time and the client resends it after a timeout.');
  for (let k = 0; k < 5; k++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Segment 2 (seq = 1101, 200 bytes) is lost on the way. The server sees nothing, so it sends no ACK.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Segment 3 arrives out of order and is kept, but byte 1101 is still missing, so the server repeats ack = 1101. Duplicate ACK number 1.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('The gap is filled. One cumulative ACK covers segments 2 to 3: ack = 1601, the next byte expected.');
  await expect(page.getByTestId('ts-step-4')).toHaveText('Fewer than three duplicate ACKs arrive, so the client resends segment 2 only when its timer runs out.');
  await both(page, '/lab/tcpseq lost segment', findings);

  // Three duplicate ACKs: fast retransmit. The longest diagram (18 segments).
  await page.getByTestId('ts-example-2').click();
  await expect(page.getByTestId('ts-answer')).toHaveText('5 segments carry 2500 bytes numbered 2001 to 4500; the last data ACK is 4501 and the client’s FIN has seq = 4501. Segment 1 is lost once: the server repeats ack = 2001 3 times and the client resends it by fast retransmit.');
  for (let k = 0; k < 10; k++) await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('The client sends segment 1 again at once (fast retransmit: three duplicate ACKs): seq = 2001, 500 bytes.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('The gap is filled. One cumulative ACK covers segments 1 to 4: ack = 4001, the next byte expected.');
  await both(page, '/lab/tcpseq fast retransmit', findings);

  // Sequence numbers are modulo 2^32.
  await page.getByTestId('ts-example-3').click();
  await expect(page.getByTestId('ts-answer')).toHaveText('2 segments carry 20 bytes numbered 4294967291 to 14; the last data ACK is 15 and the client’s FIN has seq = 15. No segment is lost.');
  await expect(page.getByTestId('ts-step-1')).toHaveText('Segment seq numbers: segment 1 = 4294967291, segment 2 = 5. Each is the previous seq plus the previous length, wrapping past 4294967295 back to 0.');
  await both(page, '/lab/tcpseq wrap-around', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ts-sizes').fill('10 2000');
  await expect(page.getByTestId('ts-error')).toHaveText('"2000" is not a segment size. Use whole numbers from 1 to 1460 bytes. Showing the last answer that worked.');
  await expect(page.getByTestId('ts-answer')).toContainText('2 segments carry 20 bytes');
  await page.getByTestId('ts-sizes').fill('10 20 30');
  await expect(page.getByTestId('ts-error')).toHaveCount(0);
  await page.getByTestId('ts-lost').fill('4');
  await expect(page.getByTestId('ts-error')).toContainText('Lost segment must be 0 (none) or a segment number from 1 to 3.');
  await page.getByTestId('ts-lost').fill('3');
  await page.getByTestId('ts-client').fill('99');
  await page.getByTestId('ts-server').fill('abc');
  await expect(page.getByTestId('ts-error')).toContainText('The server’s first sequence number must be a whole number from 0 to 4294967295.');
  await page.getByTestId('ts-server').fill('499');
  await expect(page.getByTestId('ts-error')).toHaveCount(0);
  await expect(page.getByTestId('ts-answer')).toHaveText('3 segments carry 60 bytes numbered 100 to 159; the last data ACK is 160 and the client’s FIN has seq = 160. Segment 3 is lost once: nothing arrives after it, so there is no duplicate ACK and the client resends it after a timeout.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tcpseq&seed=5');
  const set = practiceSet(5, 5, ['tcpseq']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('TCP sequence and ACK numbers');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
