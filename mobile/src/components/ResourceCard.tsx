import * as WebBrowser from 'expo-web-browser';
import { CalendarPlus, ExternalLink } from 'lucide-react-native';
import type { OpenResource } from '@learnivo/shared';
import { Badge, Button, Card, Row, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { getState } from '@/stores/db';
import { space } from '@/theme/tokens';

/** Opens a resource in the in-app browser (website: a new tab). */
export function openResource(r: Pick<OpenResource, 'url'>): void {
  void WebBrowser.openBrowserAsync(r.url);
}

/** Adds an undated "Study: …" task so the resource shows up in the planner. */
export function planResource(r: Pick<OpenResource, 'title' | 'provider'>, subjectId: string | null): void {
  getState().create('tasks', {
    title: `Study: ${r.title} (${r.provider})`.slice(0, 140),
    due: null,
    dueTime: null,
    estMinutes: 45,
    priority: 2,
    kind: 'task',
    subjectId,
    done: false,
    reminderId: null,
  });
  toast('Added to your planner', 'success');
}

export function ResourceCard({ r, subjectId = null, testID }: { r: OpenResource; subjectId?: string | null; testID?: string }) {
  return (
    <Card testID={testID}>
      <Stack gap={space.xs}>
        <T variant="h3">{r.title}</T>
        <T variant="small" tone="muted">
          {r.provider} · {r.kind}
        </T>
        <Row style={{ flexWrap: 'wrap' }}>
          <Badge label={r.open ? `Open licence: ${r.licence}` : r.licence} tone={r.open ? 'accent' : 'muted'} />
        </Row>
        <T variant="small">{r.note}</T>
        <Row style={{ flexWrap: 'wrap' }}>
          <Button title="Open" icon={ExternalLink} size="sm" onPress={() => openResource(r)} testID={testID ? `${testID}-open` : undefined} />
          <Button title="Add to planner" icon={CalendarPlus} size="sm" variant="secondary" onPress={() => planResource(r, subjectId)} testID={testID ? `${testID}-plan` : undefined} />
        </Row>
      </Stack>
    </Card>
  );
}
