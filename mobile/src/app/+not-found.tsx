import { router } from 'expo-router';
import { Compass } from 'lucide-react-native';
import { EmptyState, Screen } from '@/components/ui/core';

export default function NotFound() {
  return (
    <Screen title="Page not found" back>
      <EmptyState icon={Compass} title="This page doesn’t exist" body="The link may be old or mistyped." action="Go home" onAction={() => router.replace('/')} />
    </Screen>
  );
}
