import { prettyTopic } from '@/utils/format';

describe('prettyTopic', () => {
  it('capitalises the first letter of each word only', () => {
    expect(prettyTopic("computer organisation/booth's multiplication")).toBe("Computer Organisation › Booth's Multiplication");
    expect(prettyTopic('algorithms/0-1 knapsack')).toBe('Algorithms › 0-1 Knapsack');
    expect(prettyTopic('dsa')).toBe('Dsa');
  });
});
