import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { FIREWALL_EXAMPLES, firewallRuleText, parseFirewall, solveFirewall, type FirewallFields, type FirewallResult } from '@learnivo/shared';
import { StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 340;
const ROW = 38;

/** The packet falls from rule to rule until one catches it. */
function Rules({ r, at }: { r: FirewallResult; at: number }) {
  const { c } = useTheme();
  const { rules, fallback } = r.input;
  const names = [...rules.map((q, i) => `${i + 1}. ${firewallRuleText(q)}`), `default: ${fallback}`];
  return (
    <Svg width={W} height={names.length * ROW + 6}>
      <G>
        {names.map((name, i) => {
          const s = r.steps.slice(0, at + 1).find((q) => q.rule === i);
          const here = r.steps[at]!.rule === i;
          const allow = (rules[i]?.action ?? fallback) === 'allow';
          const col = !s ? c.textMuted : s.fits ? (allow ? c.accent : c.danger) : c.textMuted;
          const y = 3 + i * ROW;
          return (
            <G key={i}>
              <Rect x={3} y={y} width={W - 6} height={ROW - 6} rx={7} fill={col} fillOpacity={s?.fits ? 0.2 : 0.05} stroke={here ? c.text : col} strokeWidth={here ? 2.4 : 1.2} strokeDasharray={i === rules.length ? '5 4' : undefined} />
              <SvgText x={14} y={y + 21} fontSize={12.5} fontWeight={s?.fits ? '700' : '400'} fill={c.text}>
                {name}
              </SvgText>
              <SvgText x={W - 14} y={y + 21} fontSize={12.5} fontWeight="700" textAnchor="end" fill={c.text}>
                {!s ? '' : s.fits ? (allow ? '✓ allow' : '✕ deny') : '↓'}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = FIREWALL_EXAMPLES[0]!.fields;

export default function FirewallLab() {
  const [t, setT] = useState<FirewallFields>(START);
  const parsed = parseFirewall(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FirewallResult>(() => solveFirewall(parseFirewall(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFirewall(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;
  const { rules } = r.input;

  return (
    <Screen title="Firewall rules" subtitle="A packet meets a list of rules from top to bottom. The first one that fits decides." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FIREWALL_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`fwl-example-${i}`} />
              ))}
            </Row>
            <Input label="Rules: action protocol source port" value={t.rules} onChangeText={(v) => setT({ ...t, rules: v })} multiline numberOfLines={5} autoCorrect={false} autoCapitalize="none" testID="fwl-rules" />
            <T variant="small">If no rule fits</T>
            <Row wrap gap={space.xs}>
              <Chip label="Deny" selected={t.fallback === 'deny'} onPress={() => setT({ ...t, fallback: 'deny' })} testID="fwl-default-deny" />
              <Chip label="Allow" selected={t.fallback === 'allow'} onPress={() => setT({ ...t, fallback: 'allow' })} testID="fwl-default-allow" />
            </Row>
            <T variant="small">The packet</T>
            <Row wrap gap={space.xs}>
              <Chip label="tcp" selected={t.proto === 'tcp'} onPress={() => setT({ ...t, proto: 'tcp' })} testID="fwl-tcp" />
              <Chip label="udp" selected={t.proto === 'udp'} onPress={() => setT({ ...t, proto: 'udp' })} testID="fwl-udp" />
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 2 }}>
                <Input label="From address" value={t.source} onChangeText={(source) => setT({ ...t, source })} autoCorrect={false} testID="fwl-source" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="To port" value={t.port} onChangeText={(port) => setT({ ...t, port })} keyboardType="number-pad" testID="fwl-port" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fwl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="fwl-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Down the list</T>
            <ScrollView horizontal tabIndex={0} role="group" accessibilityLabel={`${rules.length} rules. ${now.note} Scroll sideways if it is wider than the screen.`}>
              <Rules r={r} at={s.index} />
            </ScrollView>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Is every rule needed?</T>
            {r.unused.length ? (
              r.unused.map((u) => (
                <T key={u.rule} variant="body" testID={`fwl-unused-${u.rule + 1}`}>
                  {u.text}
                </T>
              ))
            ) : (
              <T variant="body" testID="fwl-all-used">
                Every rule is the first to catch some packet.
              </T>
            )}
            <MonoTable label="What each rule checked for this packet" header={['rule', 'protocol', 'source', 'port']} rows={r.steps.filter((q) => q.rule < rules.length).map((q) => [String(q.rule + 1), q.proto ? 'yes' : 'no', q.source ? 'yes' : 'no', q.port ? 'yes' : 'no'])} testID="fwl-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"allow tcp 10.0.0.0/8 22\n= let tcp from 10.x.x.x reach port 22"}
            </T>
            <T variant="small">{"Order matters. The same rules in another order can give another result, so put narrow exceptions above broad rules."}</T>
            <T variant="small">{"End with deny. Then anything you forgot stays closed, and you notice it because something does not work, not because someone got in."}</T>
            <T variant="small">{"A rule hidden by earlier ones looks like protection but does nothing. If it says the opposite of the rule that hides it, that is usually a mistake."}</T>
            <T variant="small">{"The source address of a packet can be forged, so a filter like this is one layer and not the whole defence."}</T>
            <T variant="caption" tone="faint">
              {"Rules guard one server and look only at protocol, source address and destination port. Real firewalls also look at the destination, the direction and whether a packet belongs to an open connection. Some systems, such as pf, use the last match instead of the first."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="firewall" />
      </Stack>
    </Screen>
  );
}
