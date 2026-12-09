import { Platform, View } from 'react-native';
import { Card, Screen, SectionHeader, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space } from '@/theme/tokens';

/** Keyboard shortcuts on the website (ADR-171). "?" opens this list from anywhere outside a text box. */
const GROUPS: { title: string; keys: [string, string][] }[] = [
  {
    title: 'Anywhere',
    keys: [
      ['Ctrl K  or  /', 'Search everything'],
      ['?', 'This list of shortcuts'],
    ],
  },
  {
    title: 'AI tutor',
    keys: [
      ['Enter', 'Send the message'],
      ['Shift Enter', 'New line'],
    ],
  },
  {
    title: 'Flashcard review',
    keys: [
      ['Space', 'Flip the card'],
      ['1  2  3  4', 'Again, Hard, Good, Easy'],
      ['Z', 'Undo the last rating'],
      ['Enter', 'Check a typed answer'],
    ],
  },
  {
    title: 'Quiz',
    keys: [
      ['1–4  or  A–D', 'Choose an option'],
      ['Enter', 'Check the answer, then go to the next question'],
    ],
  },
  {
    title: 'Calculator',
    keys: [['Enter', 'Work out the expression']],
  },
];

export default function ShortcutsScreen() {
  const { c } = useTheme();
  return (
    <Screen title="Keyboard shortcuts" subtitle={Platform.OS === 'web' ? 'For the website on a computer' : 'These work on the website with a keyboard'} back>
      {GROUPS.map((g) => (
        <View key={g.title} style={{ gap: space.sm }}>
          <SectionHeader title={g.title} />
          <Card testID="shortcut-group">
            {g.keys.map(([key, what]) => (
              <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 36 }}>
                <View style={{ minWidth: 120, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.cardAlt, alignSelf: 'flex-start' }}>
                  <T variant="small" style={{ fontFamily: fonts.mono }}>
                    {key}
                  </T>
                </View>
                <T variant="small" style={{ flex: 1 }}>
                  {what}
                </T>
              </View>
            ))}
          </Card>
        </View>
      ))}
    </Screen>
  );
}
