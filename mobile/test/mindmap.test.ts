import { addMindChild, removeMindNode, validateMindTree } from '@learnivo/shared';
import { ApiError } from '@/services/api';
import { generateArtifacts } from '@/services/generate';
import { mindMapFromNote, newBlankMindMap, newNodeId, saveMindNodes } from '@/services/mindmap';
import { getState, live } from '@/stores/db';
import { freshStore, restart } from './helpers';

jest.mock('@/services/api', () => {
  const actual = jest.requireActual('@/services/api');
  return { ...actual, generate: jest.fn() };
});
const api = jest.requireMock('@/services/api') as { generate: jest.Mock };

beforeEach(async () => {
  await freshStore();
  api.generate.mockReset();
});

const NOTE = `# Paging

Paging splits memory into fixed-size frames.

## Key concepts
- **Page table**: maps pages to frames
- **TLB**: a cache of recent translations

## Problems
- Internal fragmentation`;

describe('mind maps', () => {
  it('makes a map from a note with no AI call, and edits survive a restart', async () => {
    const note = getState().create('notes', { title: 'Paging', body: NOTE, origin: 'manual' });
    const map = mindMapFromNote(note.id);
    expect(api.generate).not.toHaveBeenCalled();
    expect(map.origin).toBe('offline');
    expect(map.sourceNoteId).toBe(note.id);
    expect(validateMindTree(map.nodes)).toEqual([]);
    expect(map.nodes.find((n) => n.label === 'Page table')!.note).toBe('maps pages to frames');

    const problems = map.nodes.find((n) => n.label === 'Problems')!;
    let nodes = addMindChild(map.nodes, problems.id, 'Table size', newNodeId());
    nodes = removeMindNode(nodes, map.nodes.find((n) => n.label === 'TLB')!.id);
    saveMindNodes(map.id, nodes);
    await restart();
    const after = getState().data.mindmaps[map.id]!;
    expect(after.nodes.map((n) => n.label)).toContain('Table size');
    expect(after.nodes.map((n) => n.label)).not.toContain('TLB');
    expect(after.version).toBeGreaterThan(1);
    // Mind maps are queued for cloud sync like other study material.
    expect(getState().outbox.some((o) => o.collection === 'mindmaps' && o.recordId === map.id)).toBe(true);
  });

  it('a note with no structure gives a clear message instead of an empty map', () => {
    const note = getState().create('notes', { title: 'x', body: 'Short.', origin: 'manual' });
    expect(() => mindMapFromNote(note.id)).toThrow(/headings or bullet points/);
  });

  it('renaming the centre idea renames the map', () => {
    const map = newBlankMindMap('Untitled');
    const root = map.nodes[0]!;
    saveMindNodes(map.id, [{ ...root, label: 'Computer networks' }]);
    expect(getState().data.mindmaps[map.id]!.title).toBe('Computer networks');
  });

  it('turns an AI node/edge map into a saved tree labelled with the provider', async () => {
    api.generate.mockResolvedValue({
      kind: 'mindmap',
      data: {
        title: 'TCP',
        nodes: [
          { id: 'root', label: 'TCP' },
          { id: 'h', label: 'Handshake', note: 'SYN, SYN-ACK, ACK' },
          { id: 'f', label: 'Flow control' },
          { id: 'w', label: 'Sliding window' },
        ],
        edges: [
          { from: 'root', to: 'h' },
          { from: 'root', to: 'f' },
          { from: 'f', to: 'w' },
        ],
      },
      meta: { provider: 'groq', model: 'm' },
    });
    const [r] = await generateArtifacts({ topic: 'TCP', kinds: ['mindmap'] });
    expect(r).toMatchObject({ kind: 'mindmap', status: 'ai' });
    const map = getState().data.mindmaps[r!.id!]!;
    expect(map).toMatchObject({ origin: 'ai', provider: 'groq', title: 'TCP' });
    expect(validateMindTree(map.nodes)).toEqual([]);
    expect(map.nodes.find((n) => n.label === 'Sliding window')!.parentId).toBe(map.nodes.find((n) => n.label === 'Flow control')!.id);
    expect(api.generate.mock.calls[0]![0]).toMatchObject({ kind: 'mindmap', topic: 'TCP' });
  });

  it('without AI, builds a clearly labelled offline map from the source, or fails honestly for a bare topic', async () => {
    api.generate.mockRejectedValue(new ApiError('Can’t reach the Learnivo server.', 'network_error', 0));
    const [offline] = await generateArtifacts({ topic: 'Paging', sourceText: NOTE, kinds: ['mindmap'] });
    expect(offline).toMatchObject({ status: 'offline' });
    expect(offline!.message).toMatch(/not AI/);
    expect(getState().data.mindmaps[offline!.id!]!.title).toBe('Paging (offline)');

    const [none] = await generateArtifacts({ topic: 'Paging', kinds: ['mindmap'] });
    expect(none).toMatchObject({ status: 'failed' });
    expect(live(getState().data.mindmaps)).toHaveLength(1);
  });
});
