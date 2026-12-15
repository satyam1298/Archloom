import { useRef, useState } from 'react';
import { Link2, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { ArchitectureNode, IdeaDetail, NodeLayer } from '../../shared/types';

interface ArchitectureCanvasProps {
  idea: IdeaDetail;
  onAddNode: (payload: {
    label: string;
    layer: NodeLayer;
    description: string;
    tech: string;
    x: number;
    y: number;
    connectFromNodeId?: string;
    edgeLabel?: string;
  }) => Promise<void>;
  onSuggestNode: () => Promise<void>;
  onUpdateNode: (
    nodeId: string,
    patch: Partial<{ label: string; layer: NodeLayer; description: string; tech: string; x: number; y: number }>
  ) => Promise<void>;
  onDeleteNode: (nodeId: string) => Promise<void>;
  onAddEdge: (payload: { sourceId: string; targetId: string; label: string }) => Promise<void>;
  onDeleteEdge: (edgeId: string) => Promise<void>;
}

const LAYER_COLORS: Record<NodeLayer, string> = {
  client: '#22d3ee',
  api: '#7c5cff',
  ai: '#10b981',
  data: '#f59e0b',
  infra: '#f43f5e',
};

export function ArchitectureCanvas({
  idea,
  onAddNode,
  onSuggestNode,
  onUpdateNode,
  onDeleteNode,
  onAddEdge,
  onDeleteEdge,
}: ArchitectureCanvasProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(idea.nodes[0]?.id ?? null);
  const [dragging, setDragging] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
    x: number;
    y: number;
  } | null>(null);
  const [isSuggesting, setIsSuggesting] = useState(false);

  // Add Node inline form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newLayer, setNewLayer] = useState<NodeLayer>('api');
  const [newTech, setNewTech] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [connectFrom, setConnectFrom] = useState('');

  // Connect edge form
  const [edgeTarget, setEdgeTarget] = useState('');
  const [edgeLabel, setEdgeLabel] = useState('requests');

  const stageRef = useRef<HTMLDivElement>(null);

  const selectedNode: ArchitectureNode | undefined = idea.nodes.find((n) => n.id === selectedNodeId) ?? idea.nodes[0];

  const getPos = (node: ArchitectureNode) => {
    if (dragging && dragging.id === node.id) {
      return { x: dragging.x, y: dragging.y };
    }
    return { x: node.x, y: node.y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, node: ArchitectureNode) => {
    e.stopPropagation();
    setSelectedNodeId(node.id);
    const stageRect = stageRef.current?.getBoundingClientRect();
    if (!stageRect) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging({
      id: node.id,
      offsetX: e.clientX - stageRect.left - node.x,
      offsetY: e.clientY - stageRect.top - node.y,
      x: node.x,
      y: node.y,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !stageRef.current) return;
    const stageRect = stageRef.current.getBoundingClientRect();
    const x = Math.max(16, Math.min(700, Math.round(e.clientX - stageRect.left - dragging.offsetX)));
    const y = Math.max(16, Math.min(370, Math.round(e.clientY - stageRect.top - dragging.offsetY)));
    setDragging((prev) => (prev ? { ...prev, x, y } : null));
  };

  const handlePointerUp = async () => {
    if (!dragging) return;
    const { id, x, y } = dragging;
    setDragging(null);
    await onUpdateNode(id, { x, y });
  };

  const handleCreateNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    await onAddNode({
      label: newLabel.trim(),
      layer: newLayer,
      tech: newTech.trim() || 'TypeScript',
      description: newDesc.trim() || 'Custom architecture module',
      x: 120 + ((idea.nodes.length * 60) % 520),
      y: 80 + ((idea.nodes.length * 55) % 240),
      connectFromNodeId: connectFrom || undefined,
      edgeLabel: 'integrates',
    });
    setNewLabel('');
    setNewTech('');
    setNewDesc('');
    setShowAddForm(false);
  };

  const handleSuggest = async () => {
    setIsSuggesting(true);
    try {
      await onSuggestNode();
    } finally {
      setIsSuggesting(false);
    }
  };

  return (
    <div>
      <div className="arch-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {(Object.keys(LAYER_COLORS) as NodeLayer[]).map((layer) => (
            <span key={layer} className="badge">
              <span className="layer-dot" style={{ background: LAYER_COLORS[layer] }} />
              {layer.toUpperCase()}
            </span>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn btn-sm" onClick={() => setShowAddForm((v) => !v)}>
            <Plus size={14} /> Add Node
          </button>
          <button type="button" className="btn btn-sm btn-accent" disabled={isSuggesting} onClick={handleSuggest}>
            <Sparkles size={14} /> {isSuggesting ? 'Designing...' : 'AI Suggest Component'}
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateNode}
          className="card"
          style={{
            marginBlockEnd: '1rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: '0.65rem',
            alignItems: 'end',
          }}
        >
          <div>
            <label className="field-label">Component Name</label>
            <input
              className="input"
              required
              placeholder="e.g. Webhook Queue"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label">Layer</label>
            <select className="select" value={newLayer} onChange={(e) => setNewLayer(e.target.value as NodeLayer)}>
              <option value="client">Client</option>
              <option value="api">API</option>
              <option value="ai">AI Engine</option>
              <option value="data">Data</option>
              <option value="infra">Infra</option>
            </select>
          </div>
          <div>
            <label className="field-label">Tech / Runtime</label>
            <input
              className="input"
              placeholder="e.g. Redis / BullMQ"
              value={newTech}
              onChange={(e) => setNewTech(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label">Connect From</label>
            <select className="select" value={connectFrom} onChange={(e) => setConnectFrom(e.target.value)}>
              <option value="">None</option>
              {idea.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
          </div>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '0.5rem' }}>
            <input
              className="input"
              placeholder="Short responsibility description..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              Create
            </button>
          </div>
        </form>
      )}

      <div className="arch-workspace">
        <div className="canvas-board">
          <div
            ref={stageRef}
            className="canvas-stage"
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            <svg
              width="920"
              height="460"
              style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            >
              <defs>
                <marker
                  id="arrowhead"
                  markerWidth="8"
                  markerHeight="6"
                  refX="7"
                  refY="3"
                  orient="auto"
                >
                  <polygon points="0 0, 8 3, 0 6" fill="#67e8f9" />
                </marker>
              </defs>

              {idea.edges.map((edge) => {
                const src = idea.nodes.find((n) => n.id === edge.sourceId);
                const tgt = idea.nodes.find((n) => n.id === edge.targetId);
                if (!src || !tgt) return null;
                const p1 = getPos(src);
                const p2 = getPos(tgt);
                const x1 = p1.x + 98;
                const y1 = p1.y + 42;
                const x2 = p2.x + 98;
                const y2 = p2.y + 42;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                return (
                  <g key={edge.id}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="rgba(103, 232, 249, 0.48)"
                      strokeWidth="2"
                      markerEnd="url(#arrowhead)"
                    />
                    <rect
                      x={mx - 48}
                      y={my - 11}
                      width="96"
                      height="20"
                      rx="6"
                      fill="#0b0e18"
                      stroke="rgba(148, 163, 184, 0.25)"
                    />
                    <text
                      x={mx}
                      y={my + 2}
                      textAnchor="middle"
                      fill="#cbd5e1"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {edge.label.slice(0, 16)}
                    </text>
                  </g>
                );
              })}
            </svg>

            {idea.nodes.map((node) => {
              const pos = getPos(node);
              const isSelected = selectedNode?.id === node.id;
              return (
                <div
                  key={node.id}
                  className={`arch-node ${isSelected ? 'selected' : ''}`}
                  style={{
                    transform: `translate(${pos.x}px, ${pos.y}px)`,
                    borderInlineStart: `3px solid ${LAYER_COLORS[node.layer]}`,
                  }}
                  onPointerDown={(e) => handlePointerDown(e, node)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                    <span
                      style={{
                        fontSize: '0.66rem',
                        fontFamily: 'var(--font-mono)',
                        color: LAYER_COLORS[node.layer],
                        fontWeight: 700,
                      }}
                    >
                      {node.layer.toUpperCase()}
                    </span>
                    <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>drag</span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.84rem', marginBlockStart: '0.2rem' }}>
                    {node.label}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', marginBlockStart: '0.2rem' }}>
                    {node.tech}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Inspector Sidebar */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <h2 className="card-title" style={{ margin: 0 }}>
            Component Inspector
          </h2>

          {selectedNode ? (
            <>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{selectedNode.label}</div>
                <div style={{ fontSize: '0.76rem', color: LAYER_COLORS[selectedNode.layer], fontFamily: 'var(--font-mono)' }}>
                  {selectedNode.layer.toUpperCase()} · {selectedNode.tech}
                </div>
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {selectedNode.description}
              </p>

              <div style={{ borderBlockStart: '1px solid var(--border-subtle)', paddingBlockStart: '0.75rem' }}>
                <label className="field-label">Connect Edge To</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <select className="select" value={edgeTarget} onChange={(e) => setEdgeTarget(e.target.value)}>
                    <option value="">Select target node...</option>
                    {idea.nodes
                      .filter((n) => n.id !== selectedNode.id)
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.label}
                        </option>
                      ))}
                  </select>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <input
                      className="input"
                      placeholder="Edge label"
                      value={edgeLabel}
                      onChange={(e) => setEdgeLabel(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-accent"
                      disabled={!edgeTarget}
                      onClick={async () => {
                        if (!edgeTarget) return;
                        await onAddEdge({
                          sourceId: selectedNode.id,
                          targetId: edgeTarget,
                          label: edgeLabel.trim() || 'calls',
                        });
                        setEdgeTarget('');
                      }}
                    >
                      <Link2 size={13} /> Link
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ borderBlockStart: '1px solid var(--border-subtle)', paddingBlockStart: '0.75rem' }}>
                <div className="field-label">Outgoing & Incoming Links</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {idea.edges
                    .filter((e) => e.sourceId === selectedNode.id || e.targetId === selectedNode.id)
                    .map((edge) => {
                      const otherId = edge.sourceId === selectedNode.id ? edge.targetId : edge.sourceId;
                      const other = idea.nodes.find((n) => n.id === otherId);
                      return (
                        <div
                          key={edge.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.76rem',
                            padding: '0.3rem 0.45rem',
                            borderRadius: '6px',
                            background: 'rgba(255,255,255,0.03)',
                          }}
                        >
                          <span>
                            {edge.sourceId === selectedNode.id ? '→' : '←'} {other?.label} ({edge.label})
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ padding: '0.15rem 0.4rem' }}
                            onClick={() => onDeleteEdge(edge.id)}
                            aria-label="Remove link"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>

              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => onDeleteNode(selectedNode.id)}
              >
                <Trash2 size={13} /> Delete Component
              </button>
            </>
          ) : (
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Click any node on the canvas to inspect or connect it.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
