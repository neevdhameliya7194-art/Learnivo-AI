import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Camera, ImagePlus, ScanText, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import { pickPhoto, preparePhoto, rememberPhoto, solveDoubt, type PreparedImage } from '@/services/doubt';
import { subjectName } from '@/services/learning';
import { radius, space } from '@/theme/tokens';
import type { DoubtMode } from '@learnivo/shared';
import { relativeTime } from '@/utils/format';

export default function ScanScreen() {
  const doubts = useCollection('doubts', { sort: byUpdatedDesc });
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const [photo, setPhoto] = useState<PreparedImage | null>(null);
  const [mode, setMode] = useState<DoubtMode>('hint');
  const [note, setNote] = useState('');
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'photo' | 'ai'>(null);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  const choose = async (source: 'camera' | 'library') => {
    setError(null);
    setBusy('photo');
    try {
      const picked = await pickPhoto(source);
      if (picked) setPhoto(await preparePhoto(picked));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open that photo.');
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    if (!photo) return;
    setError(null);
    setBusy('ai');
    ctrl.current = new AbortController();
    try {
      const d = await solveDoubt({ image: photo, mode, note, subjectId }, ctrl.current.signal);
      rememberPhoto(d.id, photo);
      setPhoto(null);
      setNote('');
      router.push(`/scan/${d.id}`);
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'cancelled')) setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen title="Image doubt scanner" subtitle="Photo of a question → the question as text, then a hint or a worked solution" back>
      <Card>
        <Stack gap={space.md}>
          {photo ? (
            <View>
              <Image
                source={{ uri: photo.dataUrl }}
                style={{ width: '100%', aspectRatio: photo.width / photo.height || 4 / 3, maxHeight: 360, borderRadius: radius.md }}
                contentFit="contain"
                accessibilityLabel="The photo you chose"
                testID="scan-photo"
              />
              <Row style={{ justifyContent: 'space-between', marginTop: space.xs }}>
                <T variant="caption" tone="faint">
                  {photo.width}×{photo.height} · {Math.round(photo.bytes / 1024)} KB after shrinking
                </T>
                <IconButton icon={X} label="Remove photo" tone="muted" onPress={() => setPhoto(null)} />
              </Row>
            </View>
          ) : (
            <Row wrap gap={space.sm}>
              <Button title="Take a photo" icon={Camera} onPress={() => void choose('camera')} loading={busy === 'photo'} testID="scan-camera" />
              <Button title="Choose from gallery" icon={ImagePlus} variant="secondary" onPress={() => void choose('library')} disabled={busy === 'photo'} testID="scan-library" />
            </Row>
          )}

          <Segmented<DoubtMode>
            options={[
              { value: 'hint', label: 'Give me a hint' },
              { value: 'solve', label: 'Full solution' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Input label="What are you stuck on? (optional)" value={note} onChangeText={setNote} placeholder="e.g. only part (b), or: I get 3 A but the book says 2 A" maxLength={500} testID="scan-note" />
          {subjects.length ? (
            <Row wrap gap={space.xs}>
              {subjects.map((s) => (
                <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(subjectId === s.id ? null : s.id)} />
              ))}
            </Row>
          ) : null}
          {error ? (
            <T variant="small" tone="danger" testID="scan-error" accessibilityLiveRegion="polite">
              {error}
            </T>
          ) : null}
          {busy === 'ai' ? (
            <Button title="Stop" variant="secondary" onPress={() => ctrl.current?.abort()} testID="scan-stop" />
          ) : (
            <Button title={mode === 'hint' ? 'Read it and give a hint' : 'Read it and solve'} icon={ScanText} onPress={() => void send()} disabled={!photo} testID="scan-send" />
          )}
          <T variant="caption" tone="faint">
            Uses one AI request. The photo is shrunk on your device and sent once to Groq, the AI service approved for private material; it is not saved by Learnivo. Only the question text and the answer are kept. Crop out names and roll numbers. Don’t use this during a live exam.
          </T>
        </Stack>
      </Card>

      <SectionHeader title="Your scanned questions" />
      {doubts.length ? (
        <Stack gap={space.sm}>
          {doubts.map((d) => (
            <Card key={d.id} onPress={() => router.push(`/scan/${d.id}`)} testID="scan-item">
              <T variant="bodyStrong" numberOfLines={2}>
                {d.legible ? d.question : 'Photo could not be read'}
              </T>
              <T variant="caption" tone="faint">
                {[d.topic, subjectName(d.subjectId), d.mode === 'hint' ? 'hint' : 'solution', relativeTime(d.updatedAt)].filter(Boolean).join(' · ')}
              </T>
            </Card>
          ))}
        </Stack>
      ) : (
        <EmptyState icon={ScanText} title="No scanned questions yet" body="Take a clear, well-lit photo of one question. Saved answers open offline." />
      )}
    </Screen>
  );
}
