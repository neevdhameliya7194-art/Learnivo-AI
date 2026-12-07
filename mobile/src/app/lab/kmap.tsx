import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { boolTable, kmapLayout, minimise, parseBoolExpr, parseMinterms, type BoolFunction } from '@learnivo/shared';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Mode = 'expr' | 'minterms';
const START_EXPR = "AB + A'C + BC";
const START = { ones: '0, 2, 5, 7, 8, 10, 13, 15', dc: '', n: 4 };
const CELL = 56;

export default function KmapLab() {
  const { c } = useTheme();
  const [mode, setMode] = useState<Mode>('minterms');
  const [expr, setExpr] = useState(START_EXPR);
  const [n, setN] = useState(START.n);
  const [ones, setOnes] = useState(START.ones);
  const [dc, setDc] = useState(START.dc);
  const [picked, setPicked] = useState(0);

  const parsed = useMemo(() => (mode === 'expr' ? parseBoolExpr(expr) : parseMinterms(ones, dc, n)), [mode, expr, ones, dc, n]);
  // The last valid function stays on screen while a mistake is being corrected.
  const [fn, setFn] = useState<BoolFunction>(() => parseMinterms(START.ones, START.dc, START.n).fn!);
  if (parsed.fn && JSON.stringify(parsed.fn) !== JSON.stringify(fn)) {
    setFn(parsed.fn);
    setPicked(0);
  }
  const r = useMemo(() => minimise(fn), [fn]);
  const map = useMemo(() => kmapLayout(fn.vars), [fn]);
  const table = useMemo(() => boolTable(fn), [fn]);
  const group = r.groups[Math.min(picked, r.groups.length - 1)];
  const valueOf = (cell: number) => (fn.ones.includes(cell) ? '1' : fn.dontCares.includes(cell) ? 'X' : '0');

  // In minterm mode a cell can be tapped: 0 → 1 → X → 0.
  const cycle = (cell: number) => {
    const v = valueOf(cell);
    const nextOnes = fn.ones.filter((x) => x !== cell);
    const nextDc = fn.dontCares.filter((x) => x !== cell);
    if (v === '0') nextOnes.push(cell);
    else if (v === '1') nextDc.push(cell);
    setOnes(nextOnes.sort((a, b) => a - b).join(', '));
    setDc(nextDc.sort((a, b) => a - b).join(', '));
  };
  const changeN = (v: number) => {
    const max = (1 << v) - 1;
    setN(v);
    setOnes(fn.ones.filter((x) => x <= max).join(', '));
    setDc(fn.dontCares.filter((x) => x <= max).join(', '));
  };

  return (
    <Screen title="Boolean simplifier" subtitle="Simplify an expression or a list of minterms with a Karnaugh map, with the reason for every group." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              <Chip label="Minterms" selected={mode === 'minterms'} onPress={() => setMode('minterms')} testID="kmap-mode-minterms" />
              <Chip label="Expression" selected={mode === 'expr'} onPress={() => setMode('expr')} testID="kmap-mode-expr" />
            </Row>
            {mode === 'expr' ? (
              <>
                <Input label="Expression (up to 4 variables)" value={expr} onChangeText={setExpr} autoCapitalize="characters" autoCorrect={false} error={parsed.error} testID="kmap-expr" />
                <T variant="caption" tone="faint">
                  + is OR. AND is a dot or just writing terms together (AB). NOT is ’ after a term (A’) or ! before it. ^ is XOR. Brackets work.
                </T>
              </>
            ) : (
              <>
                <Row wrap gap={space.xs}>
                  {[2, 3, 4].map((v) => (
                    <Chip key={v} label={`${v} variables`} selected={n === v} onPress={() => changeN(v)} testID={`kmap-vars-${v}`} />
                  ))}
                </Row>
                <Input label="Minterms (where the output is 1)" value={ones} onChangeText={setOnes} keyboardType="numbers-and-punctuation" testID="kmap-ones" />
                <Input label="Don’t-cares (optional)" value={dc} onChangeText={setDc} keyboardType="numbers-and-punctuation" error={parsed.error} testID="kmap-dc" />
              </>
            )}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="caption" tone="muted">
              Simplest sum of products
            </T>
            <T variant="h2" testID="kmap-sop" selectable accessibilityLiveRegion="polite">
              F = {r.sop}
            </T>
            <T variant="caption" tone="muted">
              Simplest product of sums
            </T>
            <T variant="bodyStrong" testID="kmap-pos" selectable>
              F = {r.pos}
            </T>
            <T variant="small" tone="muted" testID="kmap-cost">
              {r.canonical} needs {r.literalsBefore} literal{r.literalsBefore === 1 ? '' : 's'} written out in full; the simplified form needs {r.literalsAfter}.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Karnaugh map</T>
            {r.groups.length ? (
              <>
                <T variant="caption" tone="muted">
                  Choose a group to mark its cells on the map:
                </T>
                <Row wrap gap={space.xs}>
                  {r.groups.map((g, i) => (
                    <Chip key={g.term} label={g.term} selected={group === g} onPress={() => setPicked(i)} testID="kmap-group" />
                  ))}
                </Row>
              </>
            ) : null}
            <ScrollView horizontal tabIndex={0} accessibilityLabel="Karnaugh map. Scroll sideways if it is wider than the screen.">
              <View>
                <Row gap={4}>
                  <View style={{ width: CELL, height: 28, justifyContent: 'center' }}>
                    <T variant="caption" tone="muted">
                      {map.rowVars}＼{map.colVars}
                    </T>
                  </View>
                  {map.colLabels.map((l) => (
                    <View key={l} style={{ width: CELL, alignItems: 'center', justifyContent: 'center' }}>
                      <T variant="smallStrong">{l}</T>
                    </View>
                  ))}
                </Row>
                {map.cells.map((row, ri) => (
                  <Row key={ri} gap={4} style={{ marginTop: 4 }}>
                    <View style={{ width: CELL, height: CELL, justifyContent: 'center' }}>
                      <T variant="smallStrong">{map.rowLabels[ri]}</T>
                    </View>
                    {row.map((cell) => {
                      const v = valueOf(cell);
                      const inGroup = !!group?.cells.includes(cell);
                      const label = `Cell ${cell}: ${v === 'X' ? 'don’t-care' : v}${inGroup ? `, in group ${group!.term}` : ''}`;
                      const style = { width: CELL, height: CELL, borderRadius: 10, borderWidth: inGroup ? 2 : 1, borderColor: inGroup ? c.accent : c.border, backgroundColor: inGroup ? c.accentSoft : c.card, alignItems: 'center', justifyContent: 'center' } as const;
                      const value = (
                        <T variant="h3" tone={v === '0' ? 'faint' : 'default'}>
                          {v}
                        </T>
                      );
                      // The minterm number and the group dot sit on top as decoration, so the button's name stays short and matches what it shows.
                      return (
                        <View key={cell} style={{ width: CELL, height: CELL }}>
                          {mode === 'minterms' ? (
                            <Pressable onPress={() => cycle(cell)} accessibilityRole="button" accessibilityLabel={`${label}. Press to change.`} style={style} testID={`kmap-cell-${cell}`}>
                              {value}
                            </Pressable>
                          ) : (
                            <View accessible accessibilityLabel={label} style={style} testID={`kmap-cell-${cell}`}>
                              {value}
                            </View>
                          )}
                          <T variant="caption" tone="faint" aria-hidden style={{ position: 'absolute', top: 2, left: 6, pointerEvents: 'none' }}>
                            {cell}
                          </T>
                          {inGroup ? (
                            <T variant="caption" aria-hidden style={{ position: 'absolute', bottom: 1, right: 6, pointerEvents: 'none' }}>
                              ●
                            </T>
                          ) : null}
                        </View>
                      );
                    })}
                  </Row>
                ))}
              </View>
            </ScrollView>
            <T variant="caption" tone="faint">
              {mode === 'minterms' ? 'Press a cell to change it: 0, then 1, then X (don’t-care). ' : ''}
              Rows and columns are in Gray-code order (00, 01, 11, 10), so neighbours differ in one variable, and the edges wrap around. The small number is the minterm; ● marks the chosen group.
            </T>
            {group ? (
              <View style={{ borderLeftWidth: 3, borderLeftColor: c.accent, paddingLeft: space.sm, gap: 2, alignItems: 'flex-start' }}>
                <Row wrap gap={space.xs}>
                  <T variant="bodyStrong" testID="kmap-group-detail">
                    {group.term}: cells {group.cells.join(', ')}
                  </T>
                  {group.essential ? <Badge label="Essential" tone="accent" /> : null}
                </Row>
              </View>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="kmap-step">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={2}>
            <T variant="h3">Truth table</T>
            <T variant="mono" tone="muted">
              {fn.vars.join('')} | F
            </T>
            {table.map((row) => (
              <T key={row.inputs} variant="mono" testID="kmap-row">
                {row.inputs} | {row.out}
              </T>
            ))}
          </Stack>
        </Card>
      </Stack>
    </Screen>
  );
}
