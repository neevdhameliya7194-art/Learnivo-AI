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
