import { useAudioRecorder, useAudioRecorderState } from "expo-audio";
import { Loader, Mic, Square, Volume2, VolumeX } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { AUDIO_LIMITS } from "@learnivo/shared";
import { IconButton, T } from "@/components/ui/core";
import { toast } from "@/components/ui/feedback";
import { ApiError } from "@/services/api";
import {
  discardRecording,
  prepareMicrophone,
  readAudio,
  releaseMicrophone,
  SPEECH_RECORDING,
  speak,
  stopSpeaking,
  transcribeAudio,
  useSpeaking,
} from "@/services/speech";
import { useTheme } from "@/theme/ThemeProvider";

/**
 * Push-to-talk: tap to start recording, tap again to stop. The clip becomes text in the message
 * box for the student to check and send; nothing is sent to the tutor automatically.
 */
export function VoiceInputButton({
  onText,
  disabled,
  label = 'Speak your question',
}: {
  onText: (text: string) => void;
  disabled?: boolean;
  /** Accessible name of the microphone button. */
  label?: string;
}) {
  const { c } = useTheme();
  const recorder = useAudioRecorder(SPEECH_RECORDING);
  const state = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<"idle" | "recording" | "working">("idle");
  const stopping = useRef(false);
  const autoStop = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (autoStop.current) clearTimeout(autoStop.current);
    },
    [],
  );

  const stop = async () => {
    if (stopping.current) return;
    stopping.current = true;
    if (autoStop.current) clearTimeout(autoStop.current);
    autoStop.current = null;
    setPhase("working");
    let uri: string | null = null;
    try {
      await recorder.stop();
      uri = recorder.uri;
      await releaseMicrophone();
      if (!uri) throw new Error("Nothing was recorded.");
      const res = await transcribeAudio(await readAudio(uri), "voice");
      if (!res.text.trim())
        toast(
          "No speech was heard. Try again a little closer to the microphone.",
          "info",
        );
      else onText(res.text.trim());
    } catch (e) {
      toast(
        e instanceof ApiError || e instanceof Error
          ? e.message
          : "Could not turn speech into text.",
        "error",
      );
    } finally {
      await discardRecording(uri);
      setPhase("idle");
      stopping.current = false;
    }
  };

  const seconds = Math.floor((state.durationMillis ?? 0) / 1000);

  const start = async () => {
    stopSpeaking();
    try {
      await prepareMicrophone();
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase("recording");
      // Spoken questions stop by themselves after the limit.
      autoStop.current = setTimeout(
        () => void stop(),
        AUDIO_LIMITS.voiceSeconds * 1000,
      );
    } catch (e) {
      toast(
        e instanceof Error ? e.message : "Could not start recording.",
        "error",
      );
    }
  };

  if (phase === "recording") {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Stop recording, ${seconds} seconds`}
        onPress={() => void stop()}
        style={[styles.btn, { backgroundColor: c.dangerSoft }]}
        testID="voice-stop"
      >
        <Square size={14} color={c.danger} fill={c.danger} />
        <T variant="caption" style={{ color: c.danger, marginLeft: 4 }}>
          {seconds}s
        </T>
      </Pressable>
    );
  }
  if (phase === "working") {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Turning speech into text"
        disabled
        style={[styles.btn, { backgroundColor: c.cardAlt }]}
        testID="voice-working"
      >
        <Loader size={18} color={c.textMuted} />
      </Pressable>
    );
  }
  return (
    <IconButton
      icon={Mic}
      label={label}
      onPress={() => void start()}
      disabled={disabled}
      testID="voice-start"
    />
  );
}

/** Reads an answer aloud with the device's voice (no internet needed, nothing is sent). */
export function ReadAloudButton({ id, text }: { id: string; text: string }) {
  const speaking = useSpeaking((s) => s.id === id);
  // Leaving the screen stops this message's speech (and only this message's).
  useEffect(
    () => () => {
      if (useSpeaking.getState().id === id) stopSpeaking();
    },
    [id],
  );
  return speaking ? (
    <IconButton
      icon={VolumeX}
      label="Stop reading aloud"
      size={17}
      tone="accent"
      onPress={stopSpeaking}
      testID="read-aloud-stop"
    />
  ) : (
    <IconButton
      icon={Volume2}
      label="Read aloud"
      size={17}
      tone="muted"
      onPress={() => speak(id, text)}
      testID="read-aloud"
    />
  );
}

const styles = StyleSheet.create({
  btn: {
    minWidth: 48,
    height: 44,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
});
