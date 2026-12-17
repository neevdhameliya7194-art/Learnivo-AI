import { WebView } from 'react-native-webview';

/** Sketchfab's own 3D viewer (phones). Navigation is kept on Sketchfab; other links open nothing. */
export function ModelFrame({ url, title }: { url: string; title: string }) {
  return (
    <WebView
      source={{ uri: url }}
      accessibilityLabel={`3D model: ${title}`}
      style={{ flex: 1, backgroundColor: 'transparent' }}
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction
      setSupportMultipleWindows={false}
      originWhitelist={['https://sketchfab.com', 'https://*.sketchfab.com', 'https://static.sketchfab.com']}
      onShouldStartLoadWithRequest={(r) => /^https:\/\/([a-z0-9-]+\.)*sketchfab\.com\//.test(r.url) || r.url === 'about:blank'}
    />
  );
}
