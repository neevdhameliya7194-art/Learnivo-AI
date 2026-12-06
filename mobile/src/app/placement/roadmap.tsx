import { CalendarPlus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { placementRoadmap, type PlacementTrack } from '@learnivo/shared';
import { Badge, Button, Card, Chip, Row, Screen, Segmented, SectionHeader, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { todayKey } from '@/services/learning';
import { addRoadmapToPlanner } from '@/services/placement';
import { space } from '@/theme/tokens';
import { minutesLabel, shortDate } from '@/utils/format';

const WEEKS = [2, 4, 8, 12, 16];
const HOURS = [3, 5, 10, 15, 20];


export default function RoadmapScreen() {
  const [track, setTrack] = useState<PlacementTrack>('product');
  const [weeks, setWeeks] = useState(8);
  const [hours, setHours] = useState(10);
  const plan = useMemo(() => placementRoadmap({ today: todayKey(), weeks, hoursPerWeek: hours, track }), [weeks, hours, track]);

  const add = () => {
    const r = addRoadmapToPlanner(plan);
    toast(r.created ? `Added ${r.created} task${r.created === 1 ? '' : 's'} to your planner${r.skipped ? ` (${r.skipped} were already there)` : ''}` : 'These tasks are already in your planner');
  };

  return (
    <Screen title="Preparation roadmap" subtitle="A realistic weekly plan up to placement season" back>
      <Card>
        <Stack gap={space.md}>
          <Stack gap={space.xs}>
            <T variant="smallStrong">Companies you are aiming for</T>
            <Segmented
              options={[
                { value: 'product', label: 'Product (more DSA)' },
                { value: 'service', label: 'Service (more aptitude)' },
              ]}
              value={track}
              onChange={setTrack}
            />
          </Stack>
          <Stack gap={space.xs}>
            <T variant="smallStrong">Weeks until placements</T>
            <Row wrap gap={space.xs}>
              {WEEKS.map((w) => (
                <Chip key={w} label={`${w} weeks`} selected={weeks === w} onPress={() => setWeeks(w)} testID={`roadmap-weeks-${w}`} />
              ))}
            </Row>
          </Stack>
          <Stack gap={space.xs}>
            <T variant="smallStrong">Hours you can give each week</T>
            <Row wrap gap={space.xs}>
              {HOURS.map((h) => (
                <Chip key={h} label={`${h} h`} selected={hours === h} onPress={() => setHours(h)} testID={`roadmap-hours-${h}`} />
              ))}
            </Row>
          </Stack>
        </Stack>
      </Card>

      {plan.warnings.map((w) => (
        <Card key={w} style={{ marginTop: space.sm }}>
          <T variant="small" tone="warning" accessibilityRole="alert" testID="roadmap-warning">
            {w}
          </T>
        </Card>
      ))}

      <Button title={`Add all ${plan.weeks.reduce((s, w) => s + w.items.length, 0)} tasks to my planner`} icon={CalendarPlus} onPress={add} style={{ marginTop: space.md }} testID="roadmap-add" />
      <T variant="caption" tone="faint" style={{ marginTop: space.xs }}>
        Each item becomes a task due at the end of its week. Change or delete them in the planner any time.
      </T>

      <SectionHeader title={`${plan.weeks.length} weeks · ${minutesLabel(plan.totalMinutes)} in total`} />
      <Stack gap={space.sm}>
        {plan.weeks.map((w) => (
          <Card key={w.week} testID="roadmap-week">
            <Stack gap={space.xs}>
              <T variant="bodyStrong">
                Week {w.week} · {shortDate(w.start)} – {shortDate(w.end)}
              </T>
              {w.items.map((i) => (
                <Row key={i.area} gap={space.sm} style={{ alignItems: 'flex-start' }}>
                  <Badge label={minutesLabel(i.minutes)} tone={i.area === 'DSA' ? 'accent' : i.area === 'Aptitude' ? 'secondary' : 'muted'} />
                  <T variant="small" style={{ flex: 1 }}>
                    {i.title}
                  </T>
                </Row>
              ))}
            </Stack>
          </Card>
        ))}
      </Stack>
    </Screen>
  );
}
