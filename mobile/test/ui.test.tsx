import { fireEvent, render, screen } from '@testing-library/react-native';
import { Button } from '@/components/ui/core';
import { Markdown } from '@/components/ui/Markdown';
import { OriginBadge } from '@/components/OriginBadge';
import { ThemeProvider } from '@/theme/ThemeProvider';

const wrap = async (ui: React.ReactElement) => {
  await render(<ThemeProvider>{ui}</ThemeProvider>);
};

describe('UI components', () => {
  it('renders markdown as text without executing HTML', async () => {
    await wrap(<Markdown source={'# Title\n\nHello **world** <script>alert(1)</script>\n\n```python\nprint(1)\n```'} />);
    expect(screen.getByText('Title')).toBeTruthy();
    expect(screen.getByText('print(1)')).toBeTruthy();
    // The script tag is shown as literal text, never interpreted
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeTruthy();
  });

  it('typesets display and tall inline maths, with a spoken label for screen readers', async () => {
    await wrap(<Markdown source={String.raw`The inverse needs $\det A \neq 0$ and $\binom{n}{k}$ ways.

$$
A = \begin{bmatrix} 1 & 2 \\
3 & 4 \end{bmatrix}
$$`} />);
    // The matrix is laid out (no flattened "[1 2; 3 4]") and read out row by row.
    expect(screen.getByLabelText('A equals 2 by 2 matrix: row 1: 1, 2; row 2: 3, 4; end matrix')).toBeTruthy();
    expect(screen.queryByText('A = [1 2; 3 4]')).toBeNull();
    // A paragraph with a tall formula (the binomial) is read as one sentence.
    expect(screen.getByLabelText('The inverse needs det A is not equal to 0 and n choose k ways.')).toBeTruthy();
  });

  it('keeps short inline maths as text and shows unknown or broken LaTeX instead of failing', async () => {
    await wrap(<Markdown source={String.raw`Complexity $O(n \log n)$ and $x^2$.

$$\frac{a}{b$$

$$\weird{x}$$`} />);
    expect(screen.getByText('O(n log n)')).toBeTruthy();
    expect(screen.getByText('x²')).toBeTruthy();
    expect(screen.getByLabelText('a over b')).toBeTruthy(); // unclosed brace: still shown
    expect(screen.getByLabelText('\\weird x')).toBeTruthy(); // unknown command kept, not dropped
    expect(screen.getByText('\\weird', { includeHiddenElements: true })).toBeTruthy();
  });

  it('makes page citations tappable', async () => {
    const onCite = jest.fn();
    await wrap(<Markdown source={'Deadlock needs four conditions [p.3].'} onCitePress={onCite} />);
    await fireEvent.press(screen.getByLabelText(/page 3/i));
    expect(onCite).toHaveBeenCalledWith(3);
  });

  it('buttons expose accessible labels and fire', async () => {
    const onPress = jest.fn();
    await wrap(<Button title="Save note" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save note' }));
    expect(onPress).toHaveBeenCalled();
  });

  it('labels offline output as not AI', async () => {
    await wrap(<OriginBadge origin="offline" />);
    expect(screen.getByText('Offline extract (not AI)')).toBeTruthy();
  });
});
