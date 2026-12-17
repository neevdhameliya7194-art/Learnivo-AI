import { View } from 'react-native';

/** Google's multicolour "G", drawn as four arcs (used only on Google sign-in buttons). */
export function GoogleMark({ size = 22 }: { size?: number }) {
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: size * 0.16, borderTopColor: '#EA4335', borderRightColor: '#4285F4', borderBottomColor: '#34A853', borderLeftColor: '#FBBC05' }}
    />
  );
}
