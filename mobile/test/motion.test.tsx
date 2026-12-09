import * as Haptics from 'expo-haptics';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { Button, Chip } from '@/components/ui/core';
import { Celebrate, FadeIn } from '@/components/ui/motion';
import { getState } from '@/stores/db';
import { ThemeProvider } from '@/theme/ThemeProvider';

// Motion layer (ADR-142): decorative only, never in the way, and off with Reduce motion.
const wrap = async (ui: React.ReactElement) => {
  await render(<ThemeProvider>{ui}</ThemeProvider>);
};

describe('motion', () => {
  beforeEach(() => {
    getState().setSettings({ reducedMotion: false });
  });

  it('FadeIn shows its content straight away to screen readers and tests', async () => {
    await wrap(
      <FadeIn delay={200}>
        <Text>Ready</Text>
      </FadeIn>,
    );
    expect(screen.getByText('Ready')).toBeTruthy();
  });

  it('the celebration plays for a new achievement, hides from screen readers and then goes away', async () => {
    await wrap(<Celebrate trigger={1} />);
    const burst = screen.getByTestId('celebrate', { includeHiddenElements: true });
    expect(burst.props.pointerEvents).toBe('none');
    expect(burst.props.accessibilityElementsHidden).toBe(true);
    expect(burst.props.importantForAccessibility).toBe('no-hide-descendants');
    await waitFor(() => expect(screen.queryByTestId('celebrate', { includeHiddenElements: true })).toBeNull(), { timeout: 3000 });
  });

  it('on phones the celebration comes with one success vibration, only when Haptic feedback is on', async () => {
    const spy = jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue(undefined);
    getState().setSettings({ haptics: true });
    await wrap(<Celebrate trigger={7} />);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
    spy.mockRestore();
  });

  it('no vibration when Haptic feedback is off', async () => {
    const spy = jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue(undefined);
    getState().setSettings({ haptics: false });
    await wrap(<Celebrate trigger={8} />);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    getState().setSettings({ haptics: true });
  });

  it('nothing plays without an achievement', async () => {
    await wrap(<Celebrate trigger={null} />);
    expect(screen.queryByTestId('celebrate', { includeHiddenElements: true })).toBeNull();
  });

  it('nothing plays with Reduce motion on', async () => {
    getState().setSettings({ reducedMotion: true });
    await wrap(<Celebrate trigger={2} />);
    await act(async () => {});
    expect(screen.queryByTestId('celebrate', { includeHiddenElements: true })).toBeNull();
  });

  it('buttons and chips with the press animation still work, and disabled ones do not', async () => {
    const onPress = jest.fn();
    const onChip = jest.fn();
    await wrap(
      <>
        <Button title="Save" onPress={onPress} />
        <Button title="Locked" onPress={onPress} disabled />
        <Chip label="Arrays" onPress={onChip} />
      </>,
    );
    await fireEvent.press(screen.getByText('Save'));
    await fireEvent.press(screen.getByText('Locked'));
    await fireEvent.press(screen.getByText('Arrays'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onChip).toHaveBeenCalledTimes(1);
  });
});
