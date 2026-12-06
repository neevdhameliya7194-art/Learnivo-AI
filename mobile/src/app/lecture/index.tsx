import { useAudioRecorder, useAudioRecorderState } from "expo-audio";
import { router } from "expo-router";
import { AudioLines, FileAudio, Mic, Square } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { AUDIO_LIMITS, formatTimestamp } from "@learnivo/shared";
import {
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Row,
  Screen,
  SectionHeader,
  Stack,
  T,
  Toggle,
} from "@/components/ui/core";
import { byUpdatedDesc, useCollection } from "@/hooks/useCollection";
import { ApiError } from "@/services/api";
import { subjectName } from "@/services/learning";
import { createLecture } from "@/services/lecture";
import {
  discardRecording,
  prepareMicrophone,
  readAudio,
  releaseMicrophone,
  SPEECH_RECORDING,
} from "@/services/speech";
import { space } from "@/theme/tokens";
import { relativeTime } from "@/utils/format";

export default function LecturesScreen() {
  const lectures = useCollection("lectures", { sort: byUpdatedDesc });
  const subjects = useCollection("subjects", {
    sort: (a, b) => a.name.localeCompare(b.name),
  });
  const [consent, setConsent] = useState(false);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "recording" | "working">("idle");
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const autoStop = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (autoStop.current) clearTimeout(autoStop.current);
    },
    [],
  );
  const recorder = useAudioRecorder(SPEECH_RECORDING);
  const rec = useAudioRecorderState(recorder, 500);
  const seconds = Math.floor((rec.durationMillis ?? 0) / 1000);

  const process = async (
    bytes: Uint8Array,
    source: "recording" | "file",
    fileName?: string,
  ) => {
    setPhase("working");
    setError(null);
    ctrl.current = new AbortController();
    try {
      const l = await createLecture(
        { bytes, title, subjectId, source, fileName, consent },
        ctrl.current.signal,
      );
      setTitle("");
      router.push(`/lecture/${l.id}`);
    } catch (e) {
      if (!(e instanceof ApiError && e.code === "cancelled"))
        setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setPhase("idle");
    }
  };

  const startRecording = async () => {
    if (!consent)
      return setError(
        "First confirm you have permission to record this lecture.",
      );
    setError(null);
    try {
      await prepareMicrophone();
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase("recording");
      // Stops by itself at the limit so a forgotten recording cannot grow past the upload size.
      autoStop.current = setTimeout(
        () => void stopRecording(),
        AUDIO_LIMITS.lectureRecordSeconds * 1000,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start recording.");
    }
  };

  const stopRecording = async () => {
    if (autoStop.current) clearTimeout(autoStop.current);
    autoStop.current = null;
    let uri: string | null = null;
    try {
      await recorder.stop();
      uri = recorder.uri;
      await releaseMicrophone();
      if (!uri) throw new Error("Nothing was recorded.");
      const bytes = await readAudio(uri);
      await discardRecording(uri);
      uri = null;
      await process(bytes, "recording");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save the recording.",
      );
      setPhase("idle");
    } finally {
      await discardRecording(uri);
    }
  };

  const pickFile = async () => {
    if (!consent)
      return setError(
        "First confirm you have permission to use this lecture recording.",
      );
    setError(null);
    try {
      const DocumentPicker = await import("expo-document-picker");
      const res = await DocumentPicker.getDocumentAsync({
        type: "audio/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const a = res.assets[0];
      if (a.size && a.size > AUDIO_LIMITS.lectureBytes)
        return setError(
          "That file is over 24 MB. Split it into shorter parts (for example 30–40 minutes each).",
        );
      await process(await readAudio(a.uri), "file", a.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open that file.");
    }
  };

  return (
    <Screen
      title="Lecture to notes"
      subtitle="Record or import a lecture, get a timestamped transcript, then notes, cards or a quiz"
      back
    >
      <Card>
        <Stack gap={space.md}>
          <Toggle
            label="I have permission to record and use this lecture (ask your teacher first)"
            value={consent}
            onValueChange={setConsent}
            testID="lecture-consent"
          />
          <Input
            label="Lecture title (optional)"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. OS — Deadlocks, 7 Dec"
            maxLength={120}
            testID="lecture-title"
          />
          {subjects.length ? (
            <Row wrap gap={space.xs}>
              {subjects.map((s) => (
                <Chip
                  key={s.id}
                  label={s.name}
                  selected={subjectId === s.id}
                  onPress={() => setSubjectId(subjectId === s.id ? null : s.id)}
                />
              ))}
            </Row>
          ) : null}

          {phase === "recording" ? (
            <View accessibilityLiveRegion="polite">
              <T variant="h2" testID="lecture-timer">
                Recording · {formatTimestamp(seconds)}
              </T>
              <T variant="caption" tone="faint">
                Keep this screen open. Recording stops by itself after{" "}
                {AUDIO_LIMITS.lectureRecordSeconds / 60} minutes.
              </T>
              <Button
                title="Stop and transcribe"
                icon={Square}
                variant="danger"
                onPress={() => void stopRecording()}
                testID="lecture-stop"
              />
            </View>
          ) : phase === "working" ? (
            <Stack gap={space.sm}>
              <T variant="bodyStrong" accessibilityLiveRegion="polite">
                Turning speech into text… a 30-minute lecture usually takes
                under a minute.
              </T>
              <Button
                title="Cancel"
                variant="secondary"
                onPress={() => ctrl.current?.abort()}
                testID="lecture-cancel"
              />
            </Stack>
          ) : (
            <Row wrap gap={space.sm}>
              <Button
                title="Record"
                icon={Mic}
                onPress={() => void startRecording()}
                disabled={!consent}
                testID="lecture-record"
              />
              <Button
                title="Import an audio file"
                icon={FileAudio}
                variant="secondary"
                onPress={() => void pickFile()}
                disabled={!consent}
                testID="lecture-import"
              />
            </Row>
          )}
          {error ? (
            <T
              variant="small"
              tone="danger"
              accessibilityLiveRegion="polite"
              testID="lecture-error"
            >
              {error}
            </T>
          ) : null}
          <T variant="caption" tone="faint">
            The audio is sent once to Groq’s speech-to-text service and is not
            kept by Learnivo; only the text is saved. Up to 24 MB per file
            (about 90 minutes recorded here). Speech to text has its own daily
            allowance: 30 minutes when signed in, 5 as a guest.
          </T>
        </Stack>
      </Card>

      <SectionHeader title="Your lectures" />
      {lectures.length ? (
        <Stack gap={space.sm}>
          {lectures.map((l) => (
            <Card
              key={l.id}
              onPress={() => router.push(`/lecture/${l.id}`)}
              testID="lecture-item"
            >
              <T variant="bodyStrong" numberOfLines={1}>
                {l.title}
              </T>
              <T variant="caption" tone="faint">
                {[
                  subjectName(l.subjectId),
                  formatTimestamp(l.durationSec),
                  l.outputs.length
                    ? `${l.outputs.length} made from it`
                    : "transcript",
                  relativeTime(l.updatedAt),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </T>
            </Card>
          ))}
        </Stack>
      ) : (
        <EmptyState
          icon={AudioLines}
          title="No lectures yet"
          body="Record a class you have permission to record, or import an audio file. Transcripts open offline."
        />
      )}
    </Screen>
  );
}
