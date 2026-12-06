/**
 * Mind maps: make one from a note instantly (offline, no AI), or from a topic or
 * document via "Create study pack" (AI when available). Editing helpers keep the
 * tree valid; see packages/shared/src/mindmap.ts.
 */
import { mindTreeFromText, type MindNode } from '@learnivo/shared';
import { getState } from '@/stores/db';
import type { MindMapRec } from '@/types/models';
import { uuid } from '@/utils/ids';
import { logSession } from './learning';

export const newNodeId = () => uuid().replace(/-/g, '').slice(0, 12);

/** Builds a map from a saved note on the device. Uses no AI and no daily allowance. */
export function mindMapFromNote(noteId: string): MindMapRec {
  const s = getState();
  const note = s.data.notes[noteId];
  if (!note) throw new Error('Note not found');
  const tree = mindTreeFromText(note.title, note.body, () => newNodeId());
  if (tree.nodes.length < 2) throw new Error('This note has no headings or bullet points to turn into branches yet.');
  const map = s.create('mindmaps', {
    title: tree.title,
    subjectId: note.subjectId ?? null,
    topicName: note.topicName ?? note.title,
    nodes: tree.nodes,
    origin: 'offline',
    provider: null,
    sourceNoteId: note.id,
    sourceDocId: note.source?.documentId ?? null,
  });
  logSession('notes', 3);
  return map;
}

export function newBlankMindMap(title: string, subjectId: string | null = null): MindMapRec {
  const label = title.trim() || 'New mind map';
  return getState().create('mindmaps', { title: label, subjectId, topicName: label, nodes: [{ id: newNodeId(), label, parentId: null }], origin: 'manual', provider: null });
}

export function saveMindNodes(id: string, nodes: MindNode[]) {
  const root = nodes.find((n) => n.parentId === null);
  getState().update('mindmaps', id, { nodes, ...(root ? { title: root.label } : {}) });
}
