import { CircleCheck, CircleX, Play, RotateCcw } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { DSA_JUDGE, JUDGE_LIMITS, buildJudgeSource, judgeReport, type JudgeMessage, type JudgeReport } from '@learnivo/shared';
import { Button, Card, Row, Stack, T } from '@/components/ui/core';
import { confirm, xpToast } from '@/components/ui/feedback';
import { markDsaVerified, saveDsaCode } from '@/services/placement';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space } from '@/theme/tokens';
import { JudgeRunner } from './JudgeRunner';

/**
 * Lets a student paste or write a JavaScript solution and run it against the problem's tests on
 * their own device. Nothing is sent anywhere. Passing every test is the only way to earn the
 * "verified coding challenge" reward.
 */
export function CodeCheck({ problemId, savedCode, verified }: { problemId: string; savedCode?: string; verified: boolean }) {
  const { c } = useTheme();
  const spec = DSA_JUDGE[problemId];
  const [code, setCode] = useState(savedCode ?? spec?.starter ?? '');
  const [run, setRun] = useState<{ id: number; source: string } | null>(null);
  const [report, setReport] = useState<JudgeReport | null>(null);
  const counter = useRef(0);
  if (!spec) return null;

  const start = () => {
    if (run) return;
    saveDsaCode(problemId, code);
    const source = buildJudgeSource(problemId, code);
    if (!source) return;
    setReport(null);
    setRun({ id: ++counter.current, source });
  };

  const done = (messages: JudgeMessage[]) => {
    const r = judgeReport(problemId, messages);
    setRun(null);
    setReport(r);
    if (r.status === 'passed') {
      const award = markDsaVerified(problemId);
      if (award.xp) xpToast(award.xp, 'Verified coding challenge');
    }
  };

  const firstFail = report?.cases.find((x) => !x.pass);
  const tone = report?.status === 'passed' ? c.accentText : c.danger;

  return (
    <Card>
      <Stack gap={space.sm}>
        <T variant="small" tone="muted">
          {`Write a JavaScript function named ${spec.fn}(${spec.params.join(', ')}). It is run on this device only, against ${spec.cases.length} tests, with no internet access and a ${JUDGE_LIMITS.timeoutMs / 1000}-second limit.`}
        </T>
        {spec.note ? (
          <T variant="small" tone="muted" testID="judge-note">
            {spec.note}
          </T>
        ) : null}
        <TextInput
          value={code}
          onChangeText={setCode}
          onBlur={() => saveDsaCode(problemId, code)}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          maxLength={JUDGE_LIMITS.codeChars}
          accessibilityLabel="Your JavaScript solution"
          placeholderTextColor={c.textFaint}
          style={{ fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: c.text, backgroundColor: c.codeBg, borderColor: c.border, borderWidth: 1, borderRadius: radius.md, padding: space.sm, minHeight: 200, textAlignVertical: 'top' }}
          testID="judge-code"
        />
        <Row gap={space.sm} wrap>
          <Button title={run ? 'Running…' : 'Run the tests'} icon={Play} onPress={start} loading={!!run} disabled={!!run || !code.trim()} testID="judge-run" />
          <Button
            title="Start again"
            icon={RotateCcw}
            variant="ghost"
            onPress={async () => {
              if (code.trim() === spec.starter.trim() || (await confirm('Clear your code?', 'Your solution is replaced by the empty starting function.', 'Clear', true))) {
                setCode(spec.starter);
                saveDsaCode(problemId, spec.starter);
                setReport(null);
              }
            }}
            testID="judge-reset"
          />
        </Row>

        {report ? (
          <View testID="judge-report" accessibilityLiveRegion="polite" style={{ gap: space.xs }}>
            <Row gap={space.xs} style={{ alignItems: 'center' }}>
              {report.status === 'passed' ? <CircleCheck size={18} color={tone} /> : <CircleX size={18} color={tone} />}
              <T variant="bodyStrong" style={{ color: tone, flex: 1 }} testID="judge-status">
                {report.status === 'passed'
                  ? `All ${report.total} tests passed`
                  : report.status === 'failed'
                    ? `${report.passed} of ${report.total} tests passed`
                    : report.status === 'timeout'
                      ? 'Stopped: took too long'
                      : report.status === 'unsupported'
                        ? 'Cannot run code here'
                        : 'The code did not run'}
              </T>
            </Row>
            {report.message ? (
              <T variant="small" testID="judge-message">
                {report.message}
              </T>
            ) : null}
            {firstFail ? (
              <View style={{ backgroundColor: c.codeBg, borderRadius: radius.md, padding: space.sm, gap: 2 }} testID="judge-fail">
                <T variant="smallStrong">{`First failing test (${firstFail.index + 1} of ${report.total})`}</T>
                <T style={{ fontFamily: fonts.mono, fontSize: 13, color: c.text }} selectable>
                  {firstFail.call}
                </T>
                <T variant="small">{`Expected: ${firstFail.expected}`}</T>
                <T variant="small">{`Your function returned: ${firstFail.got}`}</T>
              </View>
            ) : null}
            {report.logs.length ? (
              <View style={{ gap: 2 }} testID="judge-logs">
                <T variant="smallStrong">console.log output</T>
                {report.logs.map((l, i) => (
                  <T key={i} style={{ fontFamily: fonts.mono, fontSize: 13, color: c.textMuted }} selectable>
                    {l}
                  </T>
                ))}
              </View>
            ) : null}
            {report.status === 'passed' ? (
              <T variant="small" tone="muted">
                {verified ? 'Verified. ' : ''}
                Passing the tests shows the answers are right on these inputs. It does not measure speed or memory, so still compare your approach with the target complexity above.
              </T>
            ) : null}
          </View>
        ) : null}
        <T variant="caption" tone="faint">
          JavaScript only. Your code never leaves this device and Learnivo&apos;s servers never run it.
        </T>
      </Stack>
      <JudgeRunner source={run?.source ?? null} runId={run?.id ?? 0} onDone={done} />
    </Card>
  );
}
