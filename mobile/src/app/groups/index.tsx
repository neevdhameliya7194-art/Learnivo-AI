import { router, useFocusEffect } from 'expo-router';
import { LogIn, Plus, ShieldAlert, ShieldCheck, Users } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Button, Card, EmptyState, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { useAuth } from '@/services/auth';
import { groupsEnabled } from '@/services/config';
import { createGroup, joinGroup, listMyGroups, mySuspension, type GroupRow } from '@/services/groups';
import { isModerator } from '@/services/moderation';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

export default function GroupsScreen() {
  const { c } = useTheme();
  const signedIn = useAuth((s) => !!s.session);
  const [groups, setGroups] = useState<(GroupRow & { role: 'owner' | 'member' })[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [myName, setMyName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [suspension, setSuspension] = useState<{ reason: string; until: string | null } | null>(null);
  const [moderator, setModerator] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!signedIn || !groupsEnabled()) return;
      let alive = true;
      listMyGroups()
        .then((g) => alive && (setGroups(g), setLoadError(null)))
        .catch((e: unknown) => alive && setLoadError(e instanceof Error ? e.message : 'Could not load your groups'));
      mySuspension()
        .then((x) => alive && setSuspension(x))
        .catch(() => undefined); // the group list above already reports connection problems
      void isModerator().then((m) => alive && setModerator(m));
      return () => {
        alive = false;
      };
    }, [signedIn]),
  );

  if (!groupsEnabled()) {
    return (
      <Screen title="Study groups" back>
        <EmptyState icon={Users} title="Coming soon" body="Private study groups are being tested and are not switched on yet." />
      </Screen>
    );
  }
  if (!signedIn) {
    return (
      <Screen title="Study groups" back>
        <EmptyState icon={Users} title="Sign in to use study groups" body="Groups are shared with other students, so they need an account. Your own notes and cards keep working without one." />
        <Button title="Sign in" icon={LogIn} onPress={() => router.push('/account')} testID="groups-sign-in" />
      </Screen>
    );
  }

  const act = async (kind: 'create' | 'join') => {
    setBusy(kind);
    setError(null);
    try {
      const id = kind === 'create' ? (await createGroup({ name, description, displayName: myName })).id : await joinGroup(code, myName);
      setName('');
      setDescription('');
      setCode('');
      router.push(`/groups/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen title="Study groups" subtitle="Private, invite-only groups to share notes, quizzes and cards" back>
      <Card>
        <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
          <ShieldCheck size={18} color={c.accent} />
          <T variant="small" tone="muted" style={{ flex: 1 }}>
            Only people with the invite code can join. Members see the name you choose here, never your email. Share your own work, not copied textbooks. Anyone can report a shared item or a message; the group owner and Learnivo moderators can remove them, and moderators can suspend accounts that break the rules. You can block someone to hide what they share and post.
          </T>
        </Row>
      </Card>

      {suspension ? (
        <Card style={{ marginTop: space.md }} testID="groups-suspended">
          <T variant="smallStrong" tone="danger">
            Your account is suspended from study groups{suspension.until ? ` until ${new Date(suspension.until).toLocaleDateString()}` : ''}.
          </T>
          <T variant="small">Reason given by the moderators: {suspension.reason}</T>
          <T variant="caption" tone="faint">
            You can still read your groups, but not post, share, join or create. The rest of Learnivo works as usual. If you think this is a mistake, reply to any account email you received from Learnivo.
          </T>
        </Card>
      ) : null}
      {moderator ? (
        <Button title="Moderator console" icon={ShieldAlert} variant="secondary" onPress={() => router.push('/moderation')} testID="groups-moderation" style={{ marginTop: space.md }} />
      ) : null}

      <Stack gap={space.sm} style={{ marginTop: space.md }}>
        <Input label="Your name in groups" value={myName} onChangeText={setMyName} placeholder="First name or nickname" maxLength={40} testID="groups-display-name" />
      </Stack>

      <SectionHeader title="Join with a code" />
      <Card>
        <Stack gap={space.sm}>
          <Input label="Invite code" value={code} onChangeText={setCode} placeholder="ABCD-EF23" autoCapitalize="characters" maxLength={12} testID="groups-code" />
          <Button title="Join group" icon={LogIn} onPress={() => void act('join')} loading={busy === 'join'} disabled={!!busy} testID="groups-join" />
        </Stack>
      </Card>

      <SectionHeader title="Start a group" />
      <Card>
        <Stack gap={space.sm}>
          <Input label="Group name" value={name} onChangeText={setName} placeholder="e.g. Sem 5 OS revision" maxLength={60} testID="groups-name" />
          <Input label="What it is for (optional)" value={description} onChangeText={setDescription} maxLength={300} testID="groups-description" />
          <Button title="Create group" icon={Plus} variant="secondary" onPress={() => void act('create')} loading={busy === 'create'} disabled={!!busy} testID="groups-create" />
        </Stack>
      </Card>
      {error ? (
        <T variant="small" tone="danger" accessibilityRole="alert" testID="groups-error" style={{ marginTop: space.sm }}>
          {error}
        </T>
      ) : null}

      <SectionHeader title="Your groups" />
      {loadError ? (
        <T variant="small" tone="danger">
          {loadError}
        </T>
      ) : groups === null ? (
        <T variant="small" tone="faint">
          Loading…
        </T>
      ) : groups.length ? (
        <Stack gap={space.sm}>
          {groups.map((g) => (
            <Card key={g.id} onPress={() => router.push(`/groups/${g.id}`)} testID="group-item">
              <T variant="bodyStrong">{g.name}</T>
              <T variant="caption" tone="faint">
                {[g.role === 'owner' ? 'You own this group' : 'Member', g.description, `created ${relativeTime(g.created_at)}`].filter(Boolean).join(' · ')}
              </T>
            </Card>
          ))}
        </Stack>
      ) : (
        <EmptyState icon={Users} title="No groups yet" body="Join with a code from a classmate, or start a group and share its code." />
      )}
    </Screen>
  );
}
