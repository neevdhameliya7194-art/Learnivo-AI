import { Brain, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { LIMITS } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useCollection } from '@/hooks/useCollection';
import { getState, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import type { MemoryItem } from '@/types/models';

const KINDS: { value: MemoryItem['kind']; label: string; example: string }[] = [
  { value: 'preference', label: 'Preference', example: 'Explain with C++ examples, step by step' },
  { value: 'goal', label: 'Goal', example: 'Preparing for GATE CSE next year' },
  { value: 'mistake', label: 'Common mistake', example: 'I mix up preemptive and non-preemptive scheduling' },
  { value: 'note', label: 'Other', example: 'Our OS course uses Galvin, 10th edition' },
];

export default function MemoryScreen() {
  const { c } = useTheme();
  const enabled = useDb((s) => s.settings.memoryEnabled);
  const items = useCollection('memory', { sort: (a, b) => b.updatedAt.localeCompare(a.updatedAt) });
  const [kind, setKind] = useState<MemoryItem['kind']>('preference');
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  const activeCount = items.filter((m) => m.enabled).length;

  return (
    <Screen title="Learnivo Brain" subtitle="Memory the tutor may use — only what you write here" back>
      <Card accent={enabled}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row style={{ flex: 1 }}>
            <Brain size={22} color={enabled ? c.accent : c.textMuted} />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Use memory in tutoring</T>
              <T variant="caption" tone="faint">
                Off by default. When on, up to {LIMITS.memoryItems} enabled entries are sent with your tutor questions.
              </T>
            </View>
          </Row>
          <Switch
            value={enabled}
            onValueChange={(memoryEnabled) => getState().setSettings({ memoryEnabled })}
            accessibilityLabel="Use memory in tutoring"
            trackColor={{ true: c.accent, false: c.cardAlt }}
            testID="memory-toggle"
          />
        </Row>
        <T variant="small" tone="muted">
          No hidden profile: Learnivo never adds entries by itself. You can switch single entries off, edit them, or delete everything at any time.
        </T>
      </Card>

      <SectionHeader title="Add an entry" />
      <Stack>
        <Row wrap>
          {KINDS.map((k) => (
            <Chip key={k.value} label={k.label} selected={kind === k.value} onPress={() => setKind(k.value)} />
          ))}
        </Row>
        <Input value={text} onChangeText={setText} placeholder={KINDS.find((k) => k.value === kind)!.example} maxLength={300} hint="Avoid personal identifiers (phone, address, ID numbers)." testID="memory-text" />
        <Button
          title="Save entry"
          icon={Plus}
          variant="secondary"
          disabled={text.trim().length < 3}
          testID="memory-save"
          onPress={() => {
            getState().create('memory', { kind, text: text.trim(), enabled: true });
            setText('');
            toast(enabled ? 'Saved — the tutor will use it' : 'Saved. Turn memory on above to use it.', 'success');
          }}
        />
      </Stack>

      <SectionHeader title={`Entries (${activeCount} active)`} />
      {items.length ? (
        <Stack gap={space.sm}>
          {items.map((m) => (
            <Card key={m.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Badge label={KINDS.find((k) => k.value === m.kind)?.label ?? m.kind} tone={m.enabled ? 'secondary' : 'muted'} />
                <Row gap={0}>
                  <Switch value={m.enabled} onValueChange={(v) => void getState().update('memory', m.id, { enabled: v })} accessibilityLabel={`Use entry: ${m.text}`} trackColor={{ true: c.accent, false: c.cardAlt }} />
                  <IconButton icon={Trash2} label="Delete entry" tone="danger" size={18} onPress={() => getState().remove('memory', m.id)} />
                </Row>
              </Row>
              {editing === m.id ? (
                <>
                  <Input value={editText} onChangeText={setEditText} maxLength={300} autoFocus />
                  <Row>
                    <Button
                      title="Save"
                      size="sm"
                      onPress={() => {
                        if (editText.trim().length >= 3) getState().update('memory', m.id, { text: editText.trim() });
                        setEditing(null);
                      }}
                    />
                    <Button title="Cancel" size="sm" variant="ghost" onPress={() => setEditing(null)} />
                  </Row>
                </>
              ) : (
                <T
                  variant="body"
                  tone={m.enabled ? 'default' : 'faint'}
                  onPress={() => {
                    setEditing(m.id);
                    setEditText(m.text);
                  }}
                  accessibilityRole="button"
                  accessibilityHint="Edit this entry">
                  {m.text}
                </T>
              )}
            </Card>
          ))}
          <Button
            title="Delete all memory"
            icon={Trash2}
            variant="danger"
            onPress={async () => {
              if (await confirm('Delete all memory?', `All ${items.length} entries will be deleted on this device and, if you sync, from your account.`, 'Delete all', true)) {
                const s = getState();
                items.forEach((m) => s.remove('memory', m.id));
                s.setSettings({ memoryEnabled: false });
                toast('Memory deleted');
              }
            }}
          />
        </Stack>
      ) : (
        <EmptyState icon={Brain} title="Nothing remembered" body="Add preferences, goals or mistakes you want the tutor to keep in mind." />
      )}
    </Screen>
  );
}
