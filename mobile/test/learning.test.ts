import { newSrsState, totalXp } from '@learnivo/shared';
import { completeQuiz, dueCards, reviewCardAction, setTaskDone } from '@/services/learning';
import { getState, live } from '@/stores/db';
import { parseCardLines } from '@/utils/cards';
import { parsePageRange } from '@/utils/pages';
import { freshStore } from './helpers';

beforeEach(freshStore);

const questions = [
  { id: 'q1', prompt: 'Which scheduling algorithm can starve long jobs?', options: ['FCFS', 'SJF', 'Round robin', 'FIFO'], answerIndex: 1, explanation: 'SJF keeps preferring short jobs.' },
  { id: 'q2', prompt: 'Deadlock needs how many Coffman conditions?', options: ['1', '2', '3', '4'], answerIndex: 3, explanation: 'All four must hold.' },
];

describe('quiz → evidence → XP', () => {
  it('scores locally, records evidence per answer and awards XP once per attempt', () => {
    const s = getState();
    const quiz = s.create('quizzes', { title: 'OS basics', topicName: 'Scheduling', questions, origin: 'manual' });
    const r = completeQuiz(quiz, [1, 3], 60);
    expect(r.score.percent).toBe(100);
    expect(live(getState().data.evidence)).toHaveLength(2);
    expect(r.xp).toBeGreaterThanOrEqual(45); // 25 quiz + 20 bonus for >= 90%
    const before = totalXp(live(getState().data.xp));
    // A second attempt is a new attempt (new XP), but the same attempt id can't be replayed
    const r2 = completeQuiz(quiz, [0, 0], 30);
    expect(r2.score.percent).toBe(0);
    expect(r2.xp).toBe(25);
    expect(totalXp(live(getState().data.xp))).toBe(before + 25);
  });
});

describe('tasks', () => {
  it('awards XP for completing a task only once, even if toggled', () => {
    const t = getState().create('tasks', { title: 'Read chapter 5', estMinutes: 30, priority: 2, done: false, kind: 'task' });
    const first = setTaskDone(t, true);
    expect(first).toBeGreaterThanOrEqual(10);
    setTaskDone(getState().data.tasks[t.id]!, false);
    const again = setTaskDone(getState().data.tasks[t.id]!, true);
    expect(again).toBe(0);
  });
});

describe('flashcards', () => {
  it('moves a card out of the due list after a Good review and logs history', () => {
    const s = getState();
    const deck = s.create('decks', { title: 'Networks', origin: 'manual' });
    const card = s.create('cards', { deckId: deck.id, front: 'TCP', back: 'Reliable transport', srs: newSrsState(new Date(Date.now() - 60_000)) });
    expect(dueCards().map((c) => c.id)).toContain(card.id);
    reviewCardAction(card, 'good');
    expect(dueCards().map((c) => c.id)).not.toContain(card.id);
    expect(live(getState().data.reviews)).toHaveLength(1);
    expect(live(getState().data.evidence)[0]!.correct).toBe(true);
  });
});

describe('input helpers', () => {
  it('parses card lines in three formats and skips duplicates', () => {
    const cards = parseCardLines('TCP :: reliable\nUDP\tconnectionless\nThrashing: excessive paging\nTCP :: again\njust a sentence');
    expect(cards.map((c) => c.front)).toEqual(['TCP', 'UDP', 'Thrashing']);
  });

  it('parses page ranges within bounds', () => {
    expect(parsePageRange('3-5, 10, 12-11, 99', 12)).toEqual([3, 4, 5, 10, 11, 12]);
    expect(parsePageRange('abc', 10)).toEqual([]);
  });
});
