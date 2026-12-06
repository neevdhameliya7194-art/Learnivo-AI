import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Chip, IconButton, Row, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

export const SPEEDS = [
  { label: 'Slow', ms: 1400 },
  { label: 'Normal', ms: 800 },
  { label: 'Fast', ms: 350 },
] as const;

/**
 * Steps through a list of precomputed frames. Playing advances on a timer; with "reduce motion"
 * on, auto-play is off and the student steps by hand. Changing `resetKey` (new input) rewinds.
 */
export function useStepper(count: number, resetKey: unknown) {
  const { reducedMotion } = useTheme();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(SPEEDS[1].ms);
  const [key, setKey] = useState(resetKey);
  const last = Math.max(0, count - 1);

  // New input: rewind (adjusting state during render, as React recommends, instead of in an effect).
  if (key !== resetKey) {
    setKey(resetKey);
    setIndex(0);
    setPlaying(false);
  }

  const safe = Math.min(index, last);
  const running = playing && safe < last;

  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => {
      setIndex((i) => Math.min(last, i + 1));
      if (safe + 1 >= last) setPlaying(false);
    }, speed);
    return () => clearTimeout(t);
  }, [running, safe, last, speed]);

  return {
    index: safe,
    count,
    playing: running,
    speed,
    canAutoPlay: !reducedMotion,
    setSpeed,
    play: useCallback(() => {
      setIndex((i) => (i >= last ? 0 : i));
      setPlaying(true);
    }, [last]),
    pause: useCallback(() => setPlaying(false), []),
    next: useCallback(() => {
      setPlaying(false);
      setIndex((i) => Math.min(last, i + 1));
    }, [last]),
    prev: useCallback(() => {
      setPlaying(false);
      setIndex((i) => Math.max(0, i - 1));
    }, []),
    reset: useCallback(() => {
      setPlaying(false);
      setIndex(0);
    }, []),
    end: useCallback(() => {
      setPlaying(false);
      setIndex(last);
    }, [last]),
  };
}

export type Stepper = ReturnType<typeof useStepper>;

/** Play/pause, step and speed controls plus the current step's explanation (read aloud on change). */
export function StepControls({ s, note }: { s: Stepper; note: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ backgroundColor: c.cardAlt, borderRadius: radius.md, padding: space.md, minHeight: 64 }}>
        <T variant="caption" tone="muted">
          Step {s.index + 1} of {s.count}
        </T>
        <T variant="body" accessibilityLiveRegion="polite" aria-live="polite" testID="lab-note">
          {note}
        </T>
      </View>
      <Row wrap gap={space.xs}>
        <IconButton icon={RotateCcw} label="Back to the start" onPress={s.reset} disabled={s.index === 0} testID="lab-reset" />
        <IconButton icon={SkipBack} label="Previous step" onPress={s.prev} disabled={s.index === 0} testID="lab-prev" />
        {s.canAutoPlay ? (
          s.playing ? (
            <IconButton icon={Pause} label="Pause" onPress={s.pause} tone="accent" testID="lab-pause" />
          ) : (
            <IconButton icon={Play} label={s.index >= s.count - 1 ? 'Replay' : 'Play'} onPress={s.play} tone="accent" testID="lab-play" />
          )
        ) : null}
        <IconButton icon={SkipForward} label="Next step" onPress={s.next} disabled={s.index >= s.count - 1} testID="lab-next" />
        <Chip label="Jump to end" onPress={s.end} testID="lab-end" />
      </Row>
      {s.canAutoPlay ? (
        <Row wrap gap={space.xs}>
          <T variant="small" tone="muted">
            Speed
          </T>
          {SPEEDS.map((sp) => (
            <Chip key={sp.label} label={sp.label} selected={s.speed === sp.ms} onPress={() => s.setSpeed(sp.ms)} />
          ))}
        </Row>
      ) : (
        <T variant="small" tone="muted">
          Reduce motion is on, so steps don’t play by themselves. Use Next step.
        </T>
      )}
    </View>
  );
}

/** A small legend item: a swatch plus a text marker, so meaning never depends on colour alone. */
export function LegendItem({ color, mark, label }: { color: string; mark: string; label: string }) {
  const { c } = useTheme();
  return (
    <Row gap={4}>
      <View style={{ minWidth: 22, height: 22, paddingHorizontal: 4, borderRadius: 6, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <T variant="caption" style={{ color: c.bg }}>
          {mark}
        </T>
      </View>
      <T variant="small" tone="muted">
        {label}
      </T>
    </Row>
  );
}
