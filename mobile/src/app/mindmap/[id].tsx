import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, Download, GitFork, ImageDown, Maximize2, Minus, NotebookPen, Pencil, Plus, Save, Trash2, X } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import {
  addMindChild,
  childrenMap,
  editMindNode,
  layoutMindMap,
  MIND_LAYOUT,
  MIND_LIMITS,
  mindMapSvg,
  mindOutlineMarkdown,
  removeMindNode,
  reorderMindNode,
  rootOf,
  subtreeIds,
  type MindNode,
} from '@learnivo/shared';
import { OriginBadge } from '@/components/OriginBadge';
import { Badge, Button, Card, EmptyState, IconButton, Input, Row, Screen, Segmented, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useRecord } from '@/hooks/useCollection';
import { subjectName } from '@/services/learning';
import { newNodeId, saveMindNodes } from '@/services/mindmap';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { exportBinaryFile, exportTextFile, safeFileName, svgToPng } from '@/utils/exportFile';
import { useSvgSnapshot } from '@/components/SvgSnapshot';

type View_ = 'map' | 'outline';
const ZOOMS = [0.4, 0.5, 0.67, 0.8, 1, 1.25, 1.5];

export default function MindMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const map = useRecord('mindmaps', id);
  const { c } = useTheme();
  const [view, setView] = useState<View_>('map');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  // null = fit to the screen automatically (until the student zooms).
  const [userZoom, setZoom] = useState<number | null>(null);
  const [viewportW, setViewportW] = useState(0);
  // Live scale while two fingers pinch the map (1 = not pinching).
  const [pinchLive] = useState(() => new Animated.Value(1));

  // Screen-reader users start on the outline: the same content, as a nested list.
  // (Browsers can't report a screen reader; react-native-web always answers yes.)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let live = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (live && on) setView('outline');
    });
    return () => {
      live = false;
    };
  }, []);

  const nodes = useMemo(() => map?.nodes ?? [], [map?.nodes]);
  const layout = useMemo(() => layoutMindMap(nodes, collapsed), [nodes, collapsed]);
  const kids = useMemo(() => childrenMap(nodes), [nodes]);
  // Draws the map as a PNG on phones (browsers use a canvas instead).
  const snapshot = useSvgSnapshot();
  const [sharing, setSharing] = useState(false);

  if (!map) {
    return (
      <Screen title="Mind map" back>
        <EmptyState icon={GitFork} title="Mind map not found" body="It may have been deleted on this or another device." action="All mind maps" onAction={() => router.replace('/mindmap')} />
      </Screen>
    );
  }

  const root = rootOf(nodes);
  const save = (next: MindNode[]) => saveMindNodes(map.id, next);
  const toggleCollapse = (nodeId: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  const select = (nodeId: string) => setSelected((cur) => (cur === nodeId ? null : nodeId));
  // Largest zoom step that fits the width; opening a map never shrinks text below 67% (scroll for the rest).
  const fitZoom = viewportW && layout.width ? (ZOOMS.filter((z) => z <= (viewportW - 2) / layout.width).at(-1) ?? ZOOMS[0]!) : 1;
  const zoom = userZoom ?? Math.min(1, Math.max(0.67, fitZoom));
  const fit = () => setZoom(Math.min(1, fitZoom));
  const stepZoom = (dir: 1 | -1) => {
    const i = ZOOMS.findIndex((z) => z >= zoom - 0.001);
    setZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, i + dir))]!);
  };

  const branchIds = nodes.filter((n) => kids.has(n.id) && n.parentId !== null).map((n) => n.id);
  const anyCollapsed = collapsed.size > 0;

  const pictureSvg = () => mindMapSvg(nodes, { background: c.bg, card: c.card, rootFill: c.accent, rootText: c.accentText, text: c.text, border: c.border, line: c.textFaint });
  const exportSvg = async () => {
    try {
      await exportTextFile(safeFileName(map.title, 'svg'), pictureSvg(), 'image/svg+xml');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed', 'error');
    }
  };
  const exportPng = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const svg = pictureSvg();
      const png = Platform.OS === 'web' ? await svgToPng(svg, 2) : await snapshot.toPng(svg, 2);
      await exportBinaryFile(safeFileName(map.title, 'png'), png, 'image/png', { share: true });
      // Phones show their own share sheet; the website says the download happened.
      if (Platform.OS === 'web') toast('Picture saved');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed', 'error');
    } finally {
      setSharing(false);
    }
  };

  // Pinch to zoom on phones: the map follows the fingers, then settles on the new zoom.
  const minZoom = ZOOMS[0] ?? 0.4;
  const maxZoom = ZOOMS[ZOOMS.length - 1] ?? 1.5;
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onUpdate((e) => pinchLive.setValue(Math.max(minZoom / zoom, Math.min(maxZoom / zoom, e.scale))))
    .onEnd((e) => {
      pinchLive.setValue(1);
      setZoom(Math.max(minZoom, Math.min(maxZoom, Math.round(zoom * e.scale * 100) / 100)));
    });

  const panel =
    selected && nodes.some((n) => n.id === selected) ? (
      <NodePanel
        key={selected}
        node={nodes.find((n) => n.id === selected)!}
        childCount={kids.get(selected)?.length ?? 0}
        collapsed={collapsed.has(selected)}
        atLimit={nodes.length >= MIND_LIMITS.maxNodes}
        onToggle={() => toggleCollapse(selected)}
        onClose={() => setSelected(null)}
        onAdd={(label) => {
          const nid = newNodeId();
          save(addMindChild(nodes, selected, label, nid));
          // Show the new branch even if this one was collapsed.
          setCollapsed((prev) => {
            const next = new Set(prev);
            next.delete(selected);
            return next;
          });
          toast('Branch added', 'success');
        }}
        onEdit={(patch) => save(editMindNode(nodes, selected, patch))}
        onMove={(dir) => save(reorderMindNode(nodes, selected, dir))}
        onDelete={async () => {
          const n = subtreeIds(nodes, selected).size;
          if (n > 1 && !(await confirm('Delete this branch?', `This removes “${nodes.find((x) => x.id === selected)?.label}” and ${n - 1} idea${n === 2 ? '' : 's'} under it.`, 'Delete', true)))
            return;
          save(removeMindNode(nodes, selected));
          setSelected(null);
        }}
      />
    ) : null;

  return (
    <Screen title={map.title} subtitle={subjectName(map.subjectId) ?? 'Mind map'} back>
      {snapshot.element}
      <Row wrap>
        <OriginBadge origin={map.origin} provider={map.provider} demo={map.demo} />
        <Badge label={`${nodes.length} ideas`} tone="muted" />
        {map.sourceNoteId && getState().data.notes[map.sourceNoteId] ? (
          <Button title="Source note" icon={NotebookPen} size="sm" variant="ghost" onPress={() => router.push(`/note/${map.sourceNoteId}`)} />
        ) : null}
      </Row>
      {map.origin === 'ai' ? (
        <T variant="caption" tone="faint">
          AI can make mistakes. Check the branches against your textbook, and edit anything that’s wrong.
        </T>
      ) : null}

      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'map', label: 'Map' },
          { value: 'outline', label: 'Outline' },
        ]}
      />

      {view === 'map' ? (
        <>
          <Row wrap>
            <IconButton icon={Minus} label="Zoom out" onPress={() => stepZoom(-1)} disabled={zoom <= ZOOMS[0]!} />
            <T variant="smallStrong" accessibilityLiveRegion="polite" style={{ minWidth: 44, textAlign: 'center' }}>
              {`${Math.round(zoom * 100)}%`}
            </T>
            <IconButton icon={Plus} label="Zoom in" onPress={() => stepZoom(1)} disabled={zoom >= ZOOMS.at(-1)!} />
            <Button title="Fit" icon={Maximize2} size="sm" variant="ghost" onPress={fit} testID="mindmap-fit" />
            {branchIds.length ? (
              <Button
                title={anyCollapsed ? 'Expand all' : 'Collapse all'}
                size="sm"
                variant="ghost"
                onPress={() => setCollapsed(anyCollapsed ? new Set() : new Set(nodes.filter((n) => n.parentId === root?.id && kids.has(n.id)).map((n) => n.id)))}
              />
            ) : null}
          </Row>
          <View
            testID="mindmap-viewport"
            onLayout={(e) => setViewportW(e.nativeEvent.layout.width)}
            style={[styles.viewport, { borderColor: c.border, backgroundColor: c.cardAlt, height: Math.max(220, Math.min(520, layout.height * zoom + 4)) }]}>
            <GestureDetector gesture={pinch}>
              <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
                <ScrollView nestedScrollEnabled>
                  <Animated.View style={{ width: layout.width * zoom, height: layout.height * zoom, transform: [{ scale: pinchLive }], transformOrigin: 'top left' }}>
                    <View style={{ width: layout.width, height: layout.height, transform: [{ scale: zoom }], transformOrigin: 'top left' }}>
                      <Svg width={layout.width} height={layout.height} style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
                        {layout.boxes.map((b) => {
                          const p = b.parentId ? layout.boxes.find((x) => x.id === b.parentId) : undefined;
                          if (!p) return null;
                          const x1 = p.x + p.w;
                          const y1 = p.y + p.h / 2;
                          const x2 = b.x;
                          const y2 = b.y + b.h / 2;
                          const mx = (x1 + x2) / 2;
                          return <Path key={b.id} d={`M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`} stroke={c.textFaint} strokeWidth={1.6} fill="none" />;
                        })}
                      </Svg>
                      {layout.boxes.map((b) => {
                        const n = nodes.find((x) => x.id === b.id)!;
                        const isRoot = b.parentId === null;
                        const isSel = selected === b.id;
                        return (
                          <Pressable
                            key={b.id}
                            testID={`mind-node-${b.depth}`}
                            accessibilityRole="button"
                            accessibilityLabel={`${n.label}${b.hiddenChildren ? `, ${b.hiddenChildren} hidden idea${b.hiddenChildren === 1 ? '' : 's'}` : ''}`}
                            accessibilityState={{ selected: isSel }}
                            onPress={() => select(b.id)}
                            style={[
                              styles.node,
                              {
                                left: b.x,
                                top: b.y,
                                width: b.w,
                                height: b.h,
                                backgroundColor: isRoot ? c.accent : c.card,
                                borderColor: isSel ? c.secondary : isRoot ? c.accent : c.border,
                                borderWidth: isSel ? 2.5 : 1,
                              },
                            ]}>
                            {/* One text with line breaks (not one element per line), so the visible words match the spoken label. */}
                            <T
                              variant={isRoot ? 'smallStrong' : 'small'}
                              tone={isRoot ? 'onAccent' : 'default'}
                              numberOfLines={b.lines.length}
                              style={{ lineHeight: MIND_LAYOUT.lineH, textAlign: 'center' }}>
                              {b.lines.join('\n')}
                            </T>
                            {b.hiddenChildren ? (
                              <View style={[styles.more, { backgroundColor: c.secondary }]}>
                                <T variant="caption" style={{ color: '#FFFFFF', fontWeight: '700' }}>{`+${b.hiddenChildren}`}</T>
                              </View>
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  </Animated.View>
                </ScrollView>
              </ScrollView>
            </GestureDetector>
          </View>
          {panel ?? (
            <T variant="caption" tone="faint">
              Tap an idea to add a branch, edit it, fold it away or delete it. Scroll to move around the map.
            </T>
          )}
        </>
      ) : (
        <Card>{root ? <OutlineRows node={root} depth={0} kids={kids} collapsed={collapsed} selected={selected} onSelect={select} onToggle={toggleCollapse} panel={panel} /> : null}</Card>
      )}

      <T variant="smallStrong">Export</T>
      <Row wrap>
        <Button
          title="Copy outline"
          icon={Copy}
          size="sm"
          variant="ghost"
          onPress={async () => {
            await Clipboard.setStringAsync(mindOutlineMarkdown(nodes));
            toast('Outline copied');
          }}
        />
        <Button
          title="Export .md"
          icon={Download}
          size="sm"
          variant="ghost"
          onPress={async () => {
            try {
              await exportTextFile(safeFileName(map.title, 'md'), `${mindOutlineMarkdown(nodes)}\n`, 'text/markdown');
            } catch (e) {
              toast(e instanceof Error ? e.message : 'Export failed', 'error');
            }
          }}
        />
        <Button title="Share picture (.png)" icon={ImageDown} size="sm" variant="secondary" loading={sharing} onPress={() => void exportPng()} testID="mindmap-export-png" />
        <Button title="Export image (.svg)" icon={ImageDown} size="sm" variant="ghost" onPress={() => void exportSvg()} testID="mindmap-export-svg" />
        <Button
          title="Delete map"
          icon={Trash2}
          size="sm"
          variant="ghost"
          onPress={async () => {
            if (await confirm('Delete mind map?', map.title, 'Delete', true)) {
              getState().remove('mindmaps', map.id);
              router.back();
            }
          }}
        />
      </Row>
    </Screen>
  );
}

function OutlineRows({
  node,
  depth,
  kids,
  collapsed,
  selected,
  onSelect,
  onToggle,
  panel,
}: {
  node: MindNode;
  depth: number;
  kids: Map<string, MindNode[]>;
  collapsed: Set<string>;
  selected: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  panel: ReactNode;
}) {
  const { c } = useTheme();
  const children = kids.get(node.id) ?? [];
  const isCollapsed = collapsed.has(node.id);
  const isSel = selected === node.id;
  const hidden = children.length && isCollapsed ? `${subtreeCount(node.id, kids) - 1} hidden idea${subtreeCount(node.id, kids) === 2 ? '' : 's'}` : null;
  // One spoken label (level + the visible text), so phones don't pause on separate pieces.
  const spoken = `${depth === 0 ? 'Main topic' : `Level ${depth}`}: ${node.label}${node.note ? `. ${node.note}` : ''}${hidden ? `. ${hidden}` : ''}`;
  return (
    <View>
      <View style={[styles.outlineRow, { paddingLeft: depth * 18 }]}>
        {children.length ? (
          <IconButton icon={isCollapsed ? ChevronRight : ChevronDown} label={`${isCollapsed ? 'Expand' : 'Collapse'} ${node.label}`} onPress={() => onToggle(node.id)} size={18} tone="muted" />
        ) : (
          <View style={{ width: 44 }} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={spoken}
          accessibilityState={{ selected: isSel }}
          onPress={() => onSelect(node.id)}
          testID={`outline-node-${depth}`}
          style={[styles.outlineText, { borderColor: isSel ? c.secondary : 'transparent', backgroundColor: isSel ? c.secondarySoft : 'transparent' }]}>
          {/* One text block with line breaks, so the visible words read in the same order as the spoken label. */}
          <T variant={depth === 0 ? 'h3' : depth === 1 ? 'bodyStrong' : 'body'}>
            {node.label}
            {node.note ? (
              <T variant="small" tone="muted">
                {`\n${node.note}`}
              </T>
            ) : null}
            {hidden ? (
              <T variant="caption" tone="faint">
                {`\n${hidden}`}
              </T>
            ) : null}
          </T>
        </Pressable>
      </View>
      {isSel ? <View style={{ paddingLeft: depth * 18 + 44, paddingBottom: space.sm }}>{panel}</View> : null}
      {!isCollapsed
        ? children.map((k) => <OutlineRows key={k.id} node={k} depth={depth + 1} kids={kids} collapsed={collapsed} selected={selected} onSelect={onSelect} onToggle={onToggle} panel={panel} />)
        : null}
    </View>
  );
}

function subtreeCount(id: string, kids: Map<string, MindNode[]>): number {
  return 1 + (kids.get(id) ?? []).reduce((sum, k) => sum + subtreeCount(k.id, kids), 0);
}

function NodePanel({
  node,
  childCount,
  collapsed,
  atLimit,
  onToggle,
  onClose,
  onAdd,
  onEdit,
  onMove,
  onDelete,
}: {
  node: MindNode;
  childCount: number;
  collapsed: boolean;
  atLimit: boolean;
  onToggle: () => void;
  onClose: () => void;
  onAdd: (label: string) => void;
  onEdit: (patch: { label: string; note: string }) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}) {
  const [mode, setMode] = useState<'view' | 'add' | 'edit'>('view');
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const isRoot = node.parentId === null;

  if (mode === 'add') {
    return (
      <Card accent>
        <Input
          label={`New branch under “${node.label}”`}
          value={label}
          onChangeText={setLabel}
          placeholder="e.g. Recovery methods"
          autoFocus
          maxLength={MIND_LIMITS.maxLabel}
          testID="mind-new-label"
          onSubmitEditing={() => label.trim() && (onAdd(label), setLabel(''), setMode('view'))}
        />
        <Row>
          <Button
            title="Add"
            icon={Plus}
            disabled={!label.trim()}
            onPress={() => {
              onAdd(label);
              setLabel('');
              setMode('view');
            }}
            style={{ flex: 1 }}
            testID="mind-add-save"
          />
          <Button title="Cancel" variant="secondary" onPress={() => setMode('view')} />
        </Row>
      </Card>
    );
  }
  if (mode === 'edit') {
    return (
      <Card accent>
        <Input label="Idea" value={label} onChangeText={setLabel} maxLength={MIND_LIMITS.maxLabel} testID="mind-edit-label" />
        <Input label="Short explanation (optional)" value={note} onChangeText={setNote} multiline maxLength={MIND_LIMITS.maxNote} testID="mind-edit-note" />
        <Row>
          <Button
            title="Save"
            icon={Save}
            disabled={!label.trim()}
            onPress={() => {
              onEdit({ label, note });
              setMode('view');
            }}
            style={{ flex: 1 }}
            testID="mind-edit-save"
          />
          <Button title="Cancel" variant="secondary" onPress={() => setMode('view')} />
        </Row>
      </Card>
    );
  }
  return (
    <Card accent>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <T variant="bodyStrong">{node.label}</T>
          {node.note ? (
            <T variant="small" tone="muted">
              {node.note}
            </T>
          ) : null}
        </View>
        <IconButton icon={X} label="Close" onPress={onClose} tone="muted" />
      </Row>
      <Row wrap>
        <Button title="Add branch" icon={Plus} size="sm" onPress={() => setMode('add')} disabled={atLimit} testID="mind-add" />
        <Button
          title="Edit"
          icon={Pencil}
          size="sm"
          variant="secondary"
          onPress={() => {
            setLabel(node.label);
            setNote(node.note ?? '');
            setMode('edit');
          }}
          testID="mind-edit"
        />
        {childCount ? <Button title={collapsed ? `Show ${childCount} branches` : 'Fold away'} size="sm" variant="secondary" onPress={onToggle} /> : null}
        {!isRoot ? (
          <>
            <IconButton icon={ArrowUp} label="Move up" onPress={() => onMove(-1)} />
            <IconButton icon={ArrowDown} label="Move down" onPress={() => onMove(1)} />
            <Button title="Delete" icon={Trash2} size="sm" variant="ghost" onPress={onDelete} testID="mind-delete" />
          </>
        ) : null}
      </Row>
      {atLimit ? (
        <T variant="caption" tone="faint">
          {`A map can hold up to ${MIND_LIMITS.maxNodes} ideas. Split big topics into separate maps.`}
        </T>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  viewport: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  node: { position: 'absolute', borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: MIND_LAYOUT.padX - 2 },
  more: { position: 'absolute', right: -10, top: -10, minWidth: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  outlineRow: { flexDirection: 'row', alignItems: 'flex-start' },
  outlineText: { flex: 1, minHeight: 44, justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 8, borderRadius: radius.sm, borderWidth: 1.5 },
});
