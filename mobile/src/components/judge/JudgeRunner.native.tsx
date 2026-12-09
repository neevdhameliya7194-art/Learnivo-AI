// Phones: the student's code runs inside a hidden WebView, which is a separate JavaScript engine
// with no access to the app's storage or sign-in. The page it loads allows no network at all
// (CSP default-src 'none') and runs the code in a worker that it stops after the time limit. If the
// page itself hangs, the WebView is thrown away shortly after.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { JUDGE_LIMITS, buildJudgeHtml, type JudgeMessage } from '@learnivo/shared';
import type { JudgeRunnerProps } from './JudgeRunner';

export type { JudgeRunnerProps };

export function JudgeRunner({ source, runId, onDone }: JudgeRunnerProps) {
  // The run that has finished; the WebView is shown only for a run that has not.
  const [doneId, setDoneId] = useState<number | null>(null);
  const messages = useRef<JudgeMessage[]>([]);
  const finished = useRef(true);

  const finish = (last?: JudgeMessage) => {
    if (finished.current) return;
    finished.current = true;
    if (last) messages.current.push(last);
    setDoneId(runId);
    onDone(messages.current);
  };

  useEffect(() => {
    if (!source) return;
    messages.current = [];
    finished.current = false;
    const backstop = setTimeout(() => finish({ t: 'timeout' }), JUDGE_LIMITS.timeoutMs + 2500);
    return () => {
      clearTimeout(backstop);
      finished.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per runId
  }, [runId]);

  if (!source || doneId === runId) return null;
  const onMessage = (e: WebViewMessageEvent) => {
    let m: JudgeMessage;
    try {
      m = JSON.parse(e.nativeEvent.data) as JudgeMessage;
    } catch {
      return;
    }
    if (!m || typeof m !== 'object' || finished.current) return;
    if (m.t === 'timeout' || m.t === 'unsupported') return finish(m);
    if (messages.current.length < 500) messages.current.push(m);
    if (m.t === 'done') finish();
  };
  return (
    <View style={{ height: 0, width: 0, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        key={runId}
        source={{ html: buildJudgeHtml(source), baseUrl: 'about:blank' }}
        originWhitelist={['about:blank']}
        javaScriptEnabled
        domStorageEnabled={false}
        cacheEnabled={false}
        incognito
        allowFileAccess={false}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(r) => r.url === 'about:blank'}
        onMessage={onMessage}
        onError={() => finish({ t: 'unsupported' })}
      />
    </View>
  );
}
