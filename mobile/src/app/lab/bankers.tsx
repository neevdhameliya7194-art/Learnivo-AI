import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { bankerRequest, bankerSafety, parseBanker, type BankerState } from '@learnivo/shared';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const START = { allocation: '0 1 0\n2 0 0\n3 0 2\n2 1 1\n0 0 2', max: '7 5 3\n3 2 2\n9 0 2\n2 2 2\n4 3 3', available: '3 3 2' };
const LETTERS = ['A', 'B', 'C', 'D'];
const CELL = { width: 34 } as const;

function Table({ title, rows, m }: { title: string; rows: number[][]; m: number }) {
  return (
    <View>
      <T variant="caption" tone="muted">
        {title}
      </T>
      <Row gap={0}>
        {LETTERS.slice(0, m).map((l) => (
          <T key={l} variant="caption" tone="faint" style={CELL}>
            {l}
          </T>
        ))}
      </Row>
      {rows.map((row, i) => (
        <Row key={i} gap={0}>
          {row.map((v, j) => (
            <T key={j} variant="small" style={CELL}>
              {v}
            </T>
          ))}
        </Row>
      ))}
    </View>
  );
}

export default function BankersLab() {
  const { c } = useTheme();
  const [allocation, setAllocation] = useState(START.allocation);
  const [max, setMax] = useState(START.max);
  const [available, setAvailable] = useState(START.available);
  const [proc, setProc] = useState(1);
  const [reqText, setReqText] = useState('1 0 2');
  const parsed = useMemo(() => parseBanker(allocation, max, available), [allocation, max, available]);
  const [state, setState] = useState<BankerState>(() => parseBanker(START.allocation, START.max, START.available).state!);
  if (parsed.state && JSON.stringify(parsed.state) !== JSON.stringify(state)) setState(parsed.state);
  const r = useMemo(() => bankerSafety(state), [state]);
  const n = state.allocation.length;
  const m = state.available.length;
  const p = Math.min(proc, n - 1);
  const req = useMemo(() => {
    const nums = (reqText.match(/\d+/g) ?? []).map(Number);
    return nums.length === m ? bankerRequest(state, p, nums) : null;
  }, [state, p, m, reqText]);

  return (
    <Screen title="Banker’s algorithm" subtitle="Is the state safe, and can a request be granted without risking deadlock?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Input label="Allocation: one line per process (P0 first), one number per resource" value={allocation} onChangeText={setAllocation} multiline style={{ minHeight: 110 }} testID="bank-allocation" />
            <Input label="Max: the same shape" value={max} onChangeText={setMax} multiline style={{ minHeight: 110 }} testID="bank-max" />
            <Input label="Available" value={available} onChangeText={setAvailable} error={parsed.error} testID="bank-available" />
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="bank-result">
                {r.safe ? `Safe sequence: ${r.sequence.map((i) => `P${i}`).join(' → ')}` : 'Unsafe state: no safe sequence'}
              </T>
              <Badge label={r.safe ? 'Safe' : 'Unsafe'} tone={r.safe ? 'accent' : 'danger'} />
            </Row>
            <ScrollView horizontal tabIndex={0} accessibilityLabel="Allocation, Max and Need tables. Scroll sideways if they are wider than the screen.">
              <Row gap={space.lg} style={{ alignItems: 'flex-start' }}>
                <View>
                  <T variant="caption"> </T>
                  <T variant="caption"> </T>
                  {state.allocation.map((_, i) => (
                    <T key={i} variant="smallStrong">
                      P{i}
                    </T>
                  ))}
                </View>
                <Table title="Allocation" rows={state.allocation} m={m} />
                <Table title="Max" rows={state.max} m={m} />
                <View testID="bank-need">
                  <Table title="Need = Max − Allocation" rows={r.need} m={m} />
                </View>
              </Row>
            </ScrollView>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Safety check, step by step</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="bank-step">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Try a request</T>
            <Row wrap gap={space.xs}>
              {state.allocation.map((_, i) => (
                <Chip key={i} label={`P${i}`} selected={p === i} onPress={() => setProc(i)} testID={`bank-proc-${i}`} />
              ))}
            </Row>
            <Input label={`P${p} requests`} value={reqText} onChangeText={setReqText} error={req ? null : `Write ${m} whole number${m === 1 ? '' : 's'}, one per resource type.`} testID="bank-request" />
            {req ? (
              <View style={{ borderLeftWidth: 3, borderLeftColor: req.granted ? c.accent : c.warning, paddingLeft: space.sm, gap: 4, alignItems: 'flex-start' }}>
                <Badge label={req.granted ? 'Granted' : 'Not granted'} tone={req.granted ? 'accent' : 'warning'} />
                <T variant="small" testID="bank-request-result" accessibilityLiveRegion="polite">
                  {req.reason}
                </T>
              </View>
            ) : null}
            <T variant="caption" tone="faint">
              A request is granted only if (1) it is within the process’s Need, (2) it is within Available, and (3) the state after granting is still safe. Trying a request does not change the tables above.
            </T>
          </Stack>
        </Card>
      </Stack>
    </Screen>
  );
}
