import { router } from 'expo-router';
import { ChevronRight, Target } from 'lucide-react-native';
import { View } from 'react-native';
import { Card, Row, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';

/** From a lab screen to practice questions on the same topic (ids from PRACTICE_TOPICS, comma separated). */
export function PractiseLink({ topics }: { topics: string }) {
  const { c } = useTheme();
  return (
    <Card onPress={() => router.push({ pathname: '/lab/practice', params: { topic: topics } })} label="Practise this topic: new numbers each time, checked at once with the working" testID="practise-link">
      <Row>
        <Target size={22} color={c.accent} />
        <View style={{ flex: 1 }}>
          <T variant="h3">Practise this topic</T>
          <T variant="small" tone="muted">
            New numbers each time. Type your answer and see the working.
          </T>
        </View>
        <ChevronRight size={20} color={c.textFaint} />
      </Row>
    </Card>
  );
}
