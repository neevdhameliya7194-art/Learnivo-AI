import { router } from 'expo-router';
import { BarChart3, Flame, Info, Sparkles, Trophy } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDaysToKey, computeAllMastery, HALF_LIFE_DAYS, levelProgress, MIN_ATTEMPTS, recommendNext, totalXp, XP_RULES, type MasteryLevel } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, ProgressBar, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { streak, todayKey } from '@/services/learning';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { minutesLabel, prettyTopic } from '@/utils/format';

const LEVEL_LABEL: Record<MasteryLevel, string> = {
  insufficient: 'Not enough evidence yet',
  learning: 'Learning',
  developing: 'Developing',
  proficient: 'Proficient',
  mastered: 'Mastered',
};

export default function Progress() {
  const { c } = useTheme();
  const evidence = useCollection('evidence');
  const sessions = useCollection('sessions');
  const attempts = useCollection('attempts');
  const reviews = useCollection('reviews');
  const xpEvents = useCollection('xp');
  const [showFormula, setShowFormula] = useState(false);
  const today = todayKey();

  const mastery = useMemo(() => computeAllMastery(evidence.map((e) => ({ ...e })), new Date()).sort((a, b) => (b.mastery ?? -1) - (a.mastery ?? -1)), [evidence]);
  const recs = useMemo(() => recommendNext(mastery), [mastery]);
  const xp = totalXp(xpEvents);
  const lvl = levelProgress(xp);
  const st = useMemo(() => streak(), [sessions, reviews, attempts]); // eslint-disable-line react-hooks/exhaustive-deps

  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDaysToKey(today, i - 6));
    return days.map((d) => ({ day: d, minutes: sessions.filter((s) => s.day === d).reduce((m, s) => m + s.minutes, 0) }));
  }, [sessions, today]);
  const maxMin = Math.max(30, ...week.map((w) => w.minutes));
  const avgQuiz = attempts.length ? Math.round(attempts.reduce((s, a) => s + a.percent, 0) / attempts.length) : null;

  const xpByKind = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of xpEvents) m.set(e.kind, (m.get(e.kind) ?? 0) + e.amount);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [xpEvents]);

  return (
    <Screen title="Progress" subtitle="Knowledge DNA — built only from your quiz and flashcard evidence" back>
      <Row wrap gap={space.md}>
        <Stat icon={Trophy} label={`Level ${lvl.level}`} value={lvl.title} />
        <Stat icon={Sparkles} label="Total XP" value={String(xp)} />
        <Stat icon={Flame} label="Streak" value={`${st.current} day${st.current === 1 ? '' : 's'}`} hint={`Best ${st.best}`} />
        <Stat icon={BarChart3} label="Avg quiz" value={avgQuiz === null ? '—' : `${avgQuiz}%`} hint={`${attempts.length} attempts`} />
      </Row>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="smallStrong">Level {lvl.level} progress</T>
          <T variant="caption" tone="faint">
            {lvl.current}/{lvl.needed} XP
          </T>
        </Row>
        <ProgressBar value={lvl.fraction} label="Level progress" />
        <T variant="caption" tone="faint">
          Streaks are flexible: one rest day a week keeps your streak alive.
        </T>
      </Card>

      <SectionHeader title="Study time · last 7 days" />
      <Card>
        <Row style={{ alignItems: 'flex-end', height: 120, gap: space.sm }} >
          {week.map((w) => (
            <View key={w.day} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`${w.day}: ${minutesLabel(w.minutes)}`}>
              <View style={{ width: '70%', height: Math.max(3, (w.minutes / maxMin) * 90), borderRadius: radius.sm, backgroundColor: w.day === today ? c.accent : c.secondary, opacity: w.minutes ? 1 : 0.25 }} />
              <T variant="caption" tone="faint">
                {new Date(`${w.day}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'narrow' })}
              </T>
            </View>
          ))}
        </Row>
        <T variant="caption" tone="faint">
          {minutesLabel(week.reduce((s, w) => s + w.minutes, 0))} this week · {reviews.length} card reviews all-time
        </T>
      </Card>

      <SectionHeader title="Knowledge DNA" action={showFormula ? 'Hide method' : 'How it works'} onAction={() => setShowFormula((v) => !v)} />
      {showFormula ? (
        <Card>
          <Row style={{ alignItems: 'flex-start' }}>
            <Info size={18} color={c.secondary} />
            <T variant="small" tone="muted" style={{ flex: 1 }}>
              Mastery is a weighted accuracy of your answers on a topic. Recent answers count more (weight halves every {HALF_LIFE_DAYS} days), harder questions count more, and answers given after a hint count less. You need at least {MIN_ATTEMPTS} answers before an estimate is shown — chatting alone never raises mastery. It is an estimate to guide revision, not a grade.
            </T>
          </Row>
        </Card>
      ) : null}
      {mastery.length ? (
        <Stack gap={space.sm}>
          {mastery.map((m) => (
            <Card key={m.topicKey} onPress={() => router.push({ pathname: '/create', params: { topic: prettyTopic(m.topicKey).split(' › ').pop() ?? m.topicKey } })} label={`Practise ${prettyTopic(m.topicKey)}`}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                  {prettyTopic(m.topicKey)}
                </T>
                <Badge label={m.mastery === null ? LEVEL_LABEL.insufficient : `${Math.round(m.mastery * 100)}% · ${LEVEL_LABEL[m.level]}`} tone={m.mastery === null ? 'muted' : m.mastery >= 0.8 ? 'accent' : m.mastery >= 0.5 ? 'secondary' : 'warning'} />
              </Row>
              {m.mastery !== null ? <ProgressBar value={m.mastery} label={`${prettyTopic(m.topicKey)} mastery`} /> : null}
              <T variant="caption" tone="faint">
                {m.attempts} answer{m.attempts === 1 ? '' : 's'}
                {m.mastery === null ? ` · ${Math.max(0, MIN_ATTEMPTS - m.attempts)} more to estimate` : ''}
              </T>
            </Card>
          ))}
        </Stack>
      ) : (
        <EmptyState icon={BarChart3} title="No evidence yet" body="Take a quiz or review flashcards. Mastery appears per topic after a few answers — an empty chart means “unknown”, not “zero”." action="Find something to practise" onAction={() => router.push('/study')} />
      )}

      {recs.length ? (
        <>
          <SectionHeader title="Recommended next" />
          {recs.map((r) => (
            <Card key={r.topicKey}>
              <T variant="bodyStrong">{prettyTopic(r.topicKey)}</T>
              <T variant="small" tone="muted">
                {r.reason}
              </T>
              <Button title="Practise this" size="sm" variant="secondary" onPress={() => router.push({ pathname: '/create', params: { topic: prettyTopic(r.topicKey).split(' › ').pop() ?? r.topicKey } })} />
            </Card>
          ))}
        </>
      ) : null}

      {xpByKind.length ? (
        <>
          <SectionHeader title="Where your XP came from" />
          <Card>
            {xpByKind.map(([kind, amount]) => (
              <Row key={kind} style={{ justifyContent: 'space-between' }}>
                <T variant="small">{XP_RULES[kind as keyof typeof XP_RULES]?.label ?? kind}</T>
                <T variant="smallStrong" tone="accent">
                  {amount} XP
                </T>
              </Row>
            ))}
            <T variant="caption" tone="faint">
              XP rewards learning actions, each counted once, with daily caps so it can’t be farmed.
            </T>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Trophy; label: string; value: string; hint?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexGrow: 1, flexBasis: 150, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, padding: space.md, gap: 4 }} accessible accessibilityLabel={`${label}: ${value}${hint ? `, ${hint}` : ''}`}>
      <Row gap={6}>
        <Icon size={16} color={c.accent} />
        <T variant="caption" tone="faint">
          {label}
        </T>
      </Row>
      <T variant="h2" numberOfLines={1}>
        {value}
      </T>
      {hint ? (
        <T variant="caption" tone="faint">
          {hint}
        </T>
      ) : null}
    </View>
  );
}
