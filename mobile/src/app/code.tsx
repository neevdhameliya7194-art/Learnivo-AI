import { Code2, NotebookPen, Square } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { TextInput } from 'react-native';
import { LIMITS } from '@learnivo/shared';
import { Badge, Button, Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { Markdown } from '@/components/ui/Markdown';
import { AI_STATUS_LABEL, useAiStatus } from '@/hooks/useAiStatus';
import { ApiError, streamPost } from '@/services/api';
import { awardXp, logSession } from '@/services/learning';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space } from '@/theme/tokens';
import { uuid } from '@/utils/ids';

type Action = 'explain' | 'debug' | 'complexity' | 'tests' | 'hint';
const LANGS = ['Python', 'C', 'C++', 'Java', 'JavaScript', 'TypeScript', 'SQL', 'Other'];
const ACTIONS: { value: Action; label: string }[] = [
  { value: 'explain', label: 'Explain' },
  { value: 'debug', label: 'Debug' },
  { value: 'complexity', label: 'Big-O' },
  { value: 'tests', label: 'Tests' },
  { value: 'hint', label: 'Hint' },
];

export default function CodeMentor() {
  const { c } = useTheme();
  const status = useAiStatus();
  const params = useLocalSearchParams<{ question?: string; action?: string }>();
  const [lang, setLang] = useState('Python');
  const [action, setAction] = useState<Action>(ACTIONS.find((a) => a.value === params.action)?.value ?? 'explain');
  const [code, setCode] = useState('');
  const [question, setQuestion] = useState(typeof params.question === 'string' ? params.question.slice(0, 1000) : '');
  const [answer, setAnswer] = useState('');
  const [provider, setProvider] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  const run = async () => {
    if (!code.trim()) return toast('Paste some code first', 'error');
    setBusy(true);
    setAnswer('');
    setError(null);
    setProvider(null);
    const started = Date.now();
    ctrl.current = new AbortController();
    let text = '';
    try {
      const requestId = uuid();
      await streamPost(
        '/api/ai/code',
        { requestId, action, language: lang, code: code.slice(0, LIMITS.codeChars), question: question.trim() || undefined },
        (e) => {
          if (e.type === 'meta') setProvider(e.provider);
          else if (e.type === 'delta') {
            text += e.text;
            setAnswer(text);
          } else if (e.type === 'error') throw new ApiError(e.message, e.code, 502);
        },
        ctrl.current.signal,
      );
      awardXp('session', `code:${requestId}`);
      logSession('code', Math.max(1, (Date.now() - started) / 60000));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'cancelled') setError(text ? 'Stopped.' : null);
      else if (e instanceof ApiError && e.aiUnavailable) setError(`The code mentor needs an AI connection — ${e.message}. Your code was not stored.`);
      else setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
      ctrl.current = null;
    }
  };

  return (
    <Screen title="Code mentor" subtitle="Explain, debug, analyse complexity, suggest tests" back>
      <Row wrap>
        <Badge label={AI_STATUS_LABEL[status]} tone={status === 'online' ? 'accent' : 'warning'} />
        <Badge label="Your code is never executed" tone="muted" />
      </Row>
      <Stack>
        <Row wrap>
          {LANGS.map((l) => (
            <Chip key={l} label={l} selected={lang === l} onPress={() => setLang(l)} />
          ))}
        </Row>
        <T variant="smallStrong">Code</T>
        <TextInput
          testID="code-input"
          accessibilityLabel="Code"
          value={code}
          onChangeText={setCode}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          placeholder={'def binary_search(a, x):\n    ...'}
          placeholderTextColor={c.textFaint}
          maxLength={LIMITS.codeChars}
          style={{ fontFamily: fonts.mono, fontSize: 13, lineHeight: 19, color: c.text, backgroundColor: c.codeBg, borderColor: c.border, borderWidth: 1, borderRadius: radius.md, padding: space.md, minHeight: 200, textAlignVertical: 'top' }}
        />
        <T variant="caption" tone="faint">
          {code.length}/{LIMITS.codeChars} characters. Don’t paste passwords, API keys or private data.
        </T>
        <Segmented value={action} onChange={setAction} options={ACTIONS} />
        <Input label="What do you want to know? (optional)" value={question} onChangeText={setQuestion} placeholder={action === 'debug' ? 'e.g. It fails for an empty list' : 'e.g. Why is this O(n log n)?'} />
        {busy ? (
          <Row>
            <Button title="Thinking…" loading onPress={() => undefined} style={{ flex: 1 }} />
            <Button title="Stop" icon={Square} variant="secondary" onPress={() => ctrl.current?.abort()} />
          </Row>
        ) : (
          <Button title={ACTIONS.find((a) => a.value === action)!.label} icon={Code2} onPress={() => void run()} disabled={!code.trim()} testID="code-run" />
        )}
      </Stack>

      {error ? (
        <Card style={{ borderColor: c.warning }}>
          <T variant="small" tone="warning">
            {error}
          </T>
        </Card>
      ) : null}

      {answer ? (
        <Card>
          <Row wrap>
            <Badge label={provider ? `AI · ${provider}` : 'AI'} tone="secondary" />
            <Badge label="Untested suggestion" tone="warning" />
          </Row>
          <Markdown source={answer} />
          <T variant="caption" tone="faint">
            AI-suggested code is not run or verified. Test it yourself before submitting.
          </T>
          {!busy ? (
            <Button
              title="Save as note"
              icon={NotebookPen}
              size="sm"
              variant="secondary"
              onPress={() => {
                const n = getState().create('notes', {
                  title: `Code mentor: ${ACTIONS.find((a) => a.value === action)!.label} (${lang})`,
                  body: `\`\`\`${lang.toLowerCase()}\n${code}\n\`\`\`\n\n${answer}`,
                  origin: 'ai',
                  provider,
                  subjectId: null,
                  topicName: null,
                  source: null,
                });
                toast('Saved to notes', 'success');
                router.push(`/note/${n.id}`);
              }}
            />
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
