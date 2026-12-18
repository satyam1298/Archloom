import { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  Download,
  History,
  Kanban,
  Layers,
  Network,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AiSettingsStatus,
  CopilotPersona,
  GenerateIdeaInput,
  IdeaDetail,
  IdeaStage,
  IdeaSummary,
  NodeLayer,
  TaskPriority,
  TaskStatus,
} from '../shared/types';
import { api } from './api';
import { ArchitectureCanvas } from './components/ArchitectureCanvas';
import { BlueprintView } from './components/BlueprintView';
import { CopilotPanel } from './components/CopilotPanel';
import { KanbanBoard } from './components/KanbanBoard';
import { SettingsModal } from './components/SettingsModal';
import { SnapshotsView } from './components/SnapshotsView';
import { SparkModal } from './components/SparkModal';

type WorkspaceTab = 'blueprint' | 'architecture' | 'roadmap' | 'snapshots';

export function App() {
  const [ideas, setIdeas] = useState<IdeaSummary[]>([]);
  const [activeIdea, setActiveIdea] = useState<IdeaDetail | null>(null);
  const [aiStatus, setAiStatus] = useState<AiSettingsStatus>({
    hasApiKey: false,
    maskedKey: null,
    activeEngine: 'local-studio',
    preferredEngine: 'auto',
    model: 'gemini-3.5-flash-lite',
    availableModels: [
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-3.8-flash',
      'gemini-3.1-pro-preview',
    ],
  });

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [tab, setTab] = useState<WorkspaceTab>('blueprint');
  const [copilotOpen, setCopilotOpen] = useState(true);
  const [persona, setPersona] = useState<CopilotPersona>('strategist');

  const [sparkOpen, setSparkOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRemixing, setIsRemixing] = useState(false);

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  }, []);

  const refreshList = useCallback(async (selectId?: string) => {
    const res = await api.listIdeas(search, stageFilter);
    setIdeas(res.ideas);
    const targetId = selectId || res.ideas[0]?.id;
    if (targetId) {
      const detail = await api.getIdea(targetId);
      setActiveIdea(detail.idea);
    } else {
      setActiveIdea(null);
    }
  }, [search, stageFilter]);

  useEffect(() => {
    void api.getAiSettings().then(setAiStatus).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void api.listIdeas(search, stageFilter).then((res) => {
        setIdeas(res.ideas);
        if (!activeIdea && res.ideas[0]) {
          void api.getIdea(res.ideas[0].id).then((d) => setActiveIdea(d.idea));
        }
      });
    }, 120);
    return () => clearTimeout(timer);
  }, [search, stageFilter]);

  const selectIdea = async (id: string) => {
    const detail = await api.getIdea(id);
    setActiveIdea(detail.idea);
  };

  const handleGenerateIdea = async (input: GenerateIdeaInput) => {
    setIsGenerating(true);
    try {
      const res = await api.generateIdea(input);
      setActiveIdea(res.idea);
      const list = await api.listIdeas(search, stageFilter);
      setIdeas(list.ideas);
      setTab('blueprint');
      if (res.fallbackReason) {
        showToast(`Gemini fallback to Demo Engine: ${res.fallbackReason}`);
      } else {
        showToast(`Forged "${res.idea.title}" via ${res.idea.aiMode === 'gemini' ? 'Gemini AI' : 'Studio Engine'}`);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStageChange = async (stage: IdeaStage) => {
    if (!activeIdea) return;
    const res = await api.updateIdeaMeta(activeIdea.id, { stage });
    setActiveIdea(res.idea);
    const list = await api.listIdeas(search, stageFilter);
    setIdeas(list.ideas);
  };

  const handleDeleteActive = async () => {
    if (!activeIdea) return;
    await api.deleteIdea(activeIdea.id);
    showToast(`Deleted "${activeIdea.title}"`);
    await refreshList();
  };

  const handleRemix = async (lens: string) => {
    if (!activeIdea) return;
    setIsRemixing(true);
    try {
      const res = await api.remixIdea(activeIdea.id, lens);
      setActiveIdea(res.idea);
      const list = await api.listIdeas(search, stageFilter);
      setIdeas(list.ideas);
      showToast(
        res.fallbackReason
          ? `Remixed in Demo mode (${res.fallbackReason})`
          : `Remixed blueprint via "${lens}" (pre-remix snapshot saved)`
      );
    } finally {
      setIsRemixing(false);
    }
  };

  const handleExportMarkdown = async () => {
    if (!activeIdea) return;
    const md = await api.exportMarkdown(activeIdea.id);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeIdea.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported Markdown blueprint');
  };

  const handleStreamCopilot = async (message: string) => {
    if (!activeIdea) return;
    setIsStreaming(true);
    setStreamingText('');

    try {
      await api.streamCopilot(
        activeIdea.id,
        { message, persona },
        {
          onUserMessage: (userMsg) => {
            setActiveIdea((prev) =>
              prev ? { ...prev, messages: [...prev.messages, userMsg] } : prev
            );
          },
          onDelta: (chunk) => {
            setStreamingText((prev) => prev + chunk);
          },
          onDone: ({ assistantMessage, fallbackReason }) => {
            setActiveIdea((prev) =>
              prev ? { ...prev, messages: [...prev.messages, assistantMessage] } : prev
            );
            setStreamingText('');
            setIsStreaming(false);
            if (fallbackReason) {
              showToast(`Co-Pilot used Demo Engine: ${fallbackReason}`);
            }
          },
          onError: (err) => {
            setIsStreaming(false);
            setStreamingText('');
            showToast(`Co-Pilot error: ${err}`);
          },
        }
      );
    } catch (err) {
      setIsStreaming(false);
      setStreamingText('');
      showToast(err instanceof Error ? err.message : 'Co-Pilot stream failed');
    }
  };

  return (
    <div className={`studio-shell ${copilotOpen ? '' : 'copilot-collapsed'}`}>
      {/* Left Sidebar: Idea Library */}
      <aside className="studio-sidebar">
        <div className="brand-bar">
          <div className="brand-logo" aria-hidden="true">
            <Cpu size={18} />
          </div>
          <div>
            <div className="brand-title">IdeaForge Studio</div>
            <div className="brand-sub">AI Venture & System Lab</div>
          </div>
        </div>

        <div className="sidebar-controls">
          <button type="button" className="btn btn-primary" onClick={() => setSparkOpen(true)}>
            <Plus size={16} /> New AI Spark
          </button>

          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                insetInlineStart: '0.7rem',
                insetBlockStart: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              className="input"
              style={{ paddingInlineStart: '2.1rem' }}
              placeholder="Search blueprints..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="Filter ideas by stage"
          >
            <option value="all">All Stages</option>
            <option value="spark">Spark</option>
            <option value="blueprint">Blueprint</option>
            <option value="building">Building</option>
            <option value="launched">Launched</option>
          </select>
        </div>

        <div className="idea-list">
          {ideas.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`idea-card-item ${activeIdea?.id === item.id ? 'active' : ''}`}
              onClick={() => selectIdea(item.id)}
            >
              <div className="idea-item-title">{item.title}</div>
              <div className="idea-item-meta">
                <span>{item.category}</span>
                <span>Score {item.overallScore}</span>
              </div>
              <div className="idea-item-meta">
                <span className="badge" style={{ fontSize: '0.65rem' }}>
                  {item.stage}
                </span>
                <span>
                  {item.doneTaskCount}/{item.taskCount} tasks
                </span>
              </div>
            </button>
          ))}
          {ideas.length === 0 && (
            <div style={{ padding: '1rem', fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
              No ideas match your filter. Click <strong>New AI Spark</strong> to create one.
            </div>
          )}
        </div>
      </aside>

      {/* Top Studio Header */}
      <header className="studio-header">
        <div className="header-left">
          {activeIdea ? (
            <>
              <div className="header-idea-title">{activeIdea.title}</div>
              <select
                className="select"
                style={{ inlineSize: 'auto', padding: '0.3rem 0.6rem', fontSize: '0.77rem' }}
                value={activeIdea.stage}
                onChange={(e) => handleStageChange(e.target.value as IdeaStage)}
                aria-label="Active idea stage"
              >
                <option value="spark">Stage: Spark</option>
                <option value="blueprint">Stage: Blueprint</option>
                <option value="building">Stage: Building</option>
                <option value="launched">Stage: Launched</option>
              </select>
            </>
          ) : (
            <div className="header-idea-title">IdeaForge Studio</div>
          )}
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setSettingsOpen(true)}
            title="Configure Gemini API Key & Model"
          >
            <span className={`layer-dot`} style={{ background: aiStatus.activeEngine === 'gemini' ? '#10b981' : '#f59e0b' }} />
            <Settings2 size={14} />
            {aiStatus.activeEngine === 'gemini' ? aiStatus.model : 'Demo Engine'}
          </button>

          {activeIdea && (
            <>
              <button type="button" className="btn btn-sm" onClick={handleExportMarkdown} title="Export Markdown">
                <Download size={14} /> Export
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={handleDeleteActive} title="Delete idea">
                <Trash2 size={14} />
              </button>
            </>
          )}

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setCopilotOpen((v) => !v)}
            aria-label={copilotOpen ? 'Hide AI Co-Pilot' : 'Show AI Co-Pilot'}
          >
            {copilotOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="studio-main">
        {activeIdea ? (
          <>
            <div className="workspace-tabbar">
              <div className="tab-group" role="tablist" aria-label="Workspace Views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'blueprint'}
                  className={`tab-btn ${tab === 'blueprint' ? 'active' : ''}`}
                  onClick={() => setTab('blueprint')}
                >
                  <Layers size={15} /> Blueprint
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'architecture'}
                  className={`tab-btn ${tab === 'architecture' ? 'active' : ''}`}
                  onClick={() => setTab('architecture')}
                >
                  <Network size={15} /> Architecture ({activeIdea.nodes.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'roadmap'}
                  className={`tab-btn ${tab === 'roadmap' ? 'active' : ''}`}
                  onClick={() => setTab('roadmap')}
                >
                  <Kanban size={15} /> Roadmap ({activeIdea.tasks.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'snapshots'}
                  className={`tab-btn ${tab === 'snapshots' ? 'active' : ''}`}
                  onClick={() => setTab('snapshots')}
                >
                  <History size={15} /> Snapshots ({activeIdea.snapshots.length})
                </button>
              </div>

              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                {activeIdea.tagline}
              </span>
            </div>

            <div className="workspace-content">
              {tab === 'blueprint' && (
                <BlueprintView idea={activeIdea} isRemixing={isRemixing} onRemix={handleRemix} />
              )}

              {tab === 'architecture' && (
                <ArchitectureCanvas
                  idea={activeIdea}
                  onAddNode={async (payload: {
                    label: string;
                    layer: NodeLayer;
                    description: string;
                    tech: string;
                    x: number;
                    y: number;
                    connectFromNodeId?: string;
                    edgeLabel?: string;
                  }) => {
                    const res = await api.addNode(activeIdea.id, payload);
                    setActiveIdea(res.idea);
                  }}
                  onSuggestNode={async () => {
                    const res = await api.suggestNode(activeIdea.id);
                    setActiveIdea(res.idea);
                    showToast(`Added "${res.node.label}" to architecture`);
                  }}
                  onUpdateNode={async (nodeId, patch) => {
                    const res = await api.updateNode(activeIdea.id, nodeId, patch);
                    setActiveIdea((prev) =>
                      prev
                        ? {
                            ...prev,
                            nodes: prev.nodes.map((n) => (n.id === nodeId ? res.node : n)),
                          }
                        : prev
                    );
                  }}
                  onDeleteNode={async (nodeId) => {
                    const res = await api.deleteNode(activeIdea.id, nodeId);
                    setActiveIdea(res.idea);
                  }}
                  onAddEdge={async (payload) => {
                    const res = await api.addEdge(activeIdea.id, payload);
                    setActiveIdea(res.idea);
                  }}
                  onDeleteEdge={async (edgeId) => {
                    await api.deleteEdge(activeIdea.id, edgeId);
                    const detail = await api.getIdea(activeIdea.id);
                    setActiveIdea(detail.idea);
                  }}
                />
              )}

              {tab === 'roadmap' && (
                <KanbanBoard
                  idea={activeIdea}
                  onAddTask={async (payload: {
                    title: string;
                    description?: string;
                    phase?: string;
                    priority?: TaskPriority;
                    estimatedHours?: number;
                  }) => {
                    const res = await api.addTask(activeIdea.id, payload);
                    setActiveIdea((prev) =>
                      prev ? { ...prev, tasks: [...prev.tasks, res.task] } : prev
                    );
                    const list = await api.listIdeas(search, stageFilter);
                    setIdeas(list.ideas);
                  }}
                  onSuggestTasks={async () => {
                    const res = await api.suggestTasks(activeIdea.id);
                    setActiveIdea((prev) =>
                      prev ? { ...prev, tasks: [...prev.tasks, ...res.tasks] } : prev
                    );
                    const list = await api.listIdeas(search, stageFilter);
                    setIdeas(list.ideas);
                    showToast(`Added ${res.tasks.length} AI-recommended tasks`);
                  }}
                  onUpdateTask={async (taskId: string, patch: Partial<{ status: TaskStatus; priority: TaskPriority }>) => {
                    const res = await api.updateTask(activeIdea.id, taskId, patch);
                    setActiveIdea((prev) =>
                      prev
                        ? {
                            ...prev,
                            tasks: prev.tasks.map((t) => (t.id === taskId ? res.task : t)),
                          }
                        : prev
                    );
                    const list = await api.listIdeas(search, stageFilter);
                    setIdeas(list.ideas);
                  }}
                  onDeleteTask={async (taskId) => {
                    await api.deleteTask(activeIdea.id, taskId);
                    setActiveIdea((prev) =>
                      prev ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) } : prev
                    );
                    const list = await api.listIdeas(search, stageFilter);
                    setIdeas(list.ideas);
                  }}
                />
              )}

              {tab === 'snapshots' && (
                <SnapshotsView
                  idea={activeIdea}
                  onCreateSnapshot={async (versionLabel, summary) => {
                    const res = await api.createSnapshot(activeIdea.id, versionLabel, summary);
                    if (res.snapshot) {
                      setActiveIdea((prev) =>
                        prev ? { ...prev, snapshots: [res.snapshot, ...prev.snapshots] } : prev
                      );
                      showToast(`Saved snapshot ${res.snapshot.versionLabel}`);
                    }
                  }}
                  onRestoreSnapshot={async (snapshotId) => {
                    const res = await api.restoreSnapshot(activeIdea.id, snapshotId);
                    setActiveIdea(res.idea);
                    showToast('Restored blueprint & architecture from snapshot');
                  }}
                />
              )}
            </div>
          </>
        ) : (
          <div style={{ margin: 'auto', textAlign: 'center', maxInlineSize: '420px', padding: '2rem' }}>
            <Sparkles size={36} style={{ color: 'var(--accent-primary)', marginBlockEnd: '0.75rem' }} />
            <h2 style={{ fontFamily: 'var(--font-display)', margin: '0 0 0.5rem 0' }}>Forge Your First Creative Idea</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.55 }}>
              Turn any rough software concept into a structured product blueprint, interactive system graph, and executable roadmap.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setSparkOpen(true)}>
              <Plus size={16} /> New AI Spark
            </button>
          </div>
        )}
      </main>

      {/* Right Panel: Streaming AI Co-Pilot */}
      {activeIdea && copilotOpen && (
        <CopilotPanel
          idea={activeIdea}
          activePersona={persona}
          onPersonaChange={setPersona}
          streamingText={streamingText}
          isStreaming={isStreaming}
          onSend={handleStreamCopilot}
          onClear={async () => {
            await api.clearCopilot(activeIdea.id);
            setActiveIdea((prev) => (prev ? { ...prev, messages: [] } : prev));
          }}
        />
      )}

      {/* Native Modals */}
      <SparkModal
        open={sparkOpen}
        isGenerating={isGenerating}
        onClose={() => setSparkOpen(false)}
        onGenerate={handleGenerateIdea}
      />

      <SettingsModal
        open={settingsOpen}
        status={aiStatus}
        onClose={() => setSettingsOpen(false)}
        onUpdated={setAiStatus}
      />

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            insetBlockEnd: '1.2rem',
            insetInlineStart: '50%',
            transform: 'translateX(-50%)',
            background: '#161b2e',
            border: '1px solid var(--accent-secondary)',
            color: '#e2e8f0',
            padding: '0.6rem 1.05rem',
            borderRadius: '999px',
            fontSize: '0.82rem',
            fontWeight: 500,
            boxShadow: '0 12px 32px rgba(0,0,0,0.55)',
            zIndex: 50,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
