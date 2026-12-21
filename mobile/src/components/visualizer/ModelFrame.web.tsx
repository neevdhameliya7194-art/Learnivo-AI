/** Sketchfab's own 3D viewer (website), in a sandboxed frame. */
export function ModelFrame({ url, title }: { url: string; title: string }) {
  return (
    <iframe
      src={url}
      title={`3D model: ${title}`}
      allow="autoplay; fullscreen; xr-spatial-tracking"
      allowFullScreen
      sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
      referrerPolicy="no-referrer"
      style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
    />
  );
}
