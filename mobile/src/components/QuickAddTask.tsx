import { parseQuickTask } from "@learnivo/shared";
import { Plus } from "lucide-react-native";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Badge, Button, Input, Row, T } from "@/components/ui/core";
import { toast } from "@/components/ui/feedback";
import { useToday } from "@/hooks/useToday";
import { getState } from "@/stores/db";

/**
 * Planner quick add (ADR-158): "DBMS assignment fri 5pm weekly !high" → a task. Parsed on the
 * device; the preview shows what was understood before anything is saved.
 */
export function QuickAddTask() {
  const today = useToday();
  const [line, setLine] = useState("");
  const parsed = useMemo(
    () => (line.trim() ? parseQuickTask(line, today) : null),
    [line, today],
  );

  const add = () => {
    if (!parsed) return;
    if (parsed.title.length < 2)
      return toast("Add a few words for the task itself", "error");
    const repeatAnchor =
      parsed.repeat === "monthly" && parsed.due
        ? Number(parsed.due.slice(8, 10))
        : null;
    getState().create("tasks", {
      title: parsed.title,
      due: parsed.due,
      dueTime: parsed.dueTime,
      estMinutes: parsed.estMinutes ?? 30,
      priority: parsed.priority ?? 2,
      kind: parsed.kind,
      subjectId: null,
      done: false,
      reminderId: null,
      repeat: parsed.repeat,
      repeatAnchor,
    });
    toast("Task added", "success");
    setLine("");
  };

  return (
    <View style={{ gap: 6 }}>
      <Row style={{ alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}>
          <Input
            value={line}
            onChangeText={setLine}
            onSubmitEditing={add}
            placeholder="Quick add: DBMS assignment fri 5pm weekly"
            accessibilityLabel="Quick add a task"
            returnKeyType="done"
            autoCorrect={false}
            testID="quick-add"
          />
        </View>
        <Button
          title="Add"
          icon={Plus}
          onPress={add}
          disabled={!parsed}
          testID="quick-add-go"
        />
      </Row>
      {parsed ? (
        <View accessibilityLiveRegion="polite">
          <Row wrap testID="quick-add-preview">
            <T variant="small" numberOfLines={1} style={{ flexShrink: 1 }}>
              “{parsed.title || "…"}”
            </T>
            {parsed.recognised.map((r) => (
              <Badge key={r} label={r} tone="accent" />
            ))}
          </Row>
        </View>
      ) : null}
    </View>
  );
}
