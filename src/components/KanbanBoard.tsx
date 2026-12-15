import { useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { IdeaDetail, RoadmapTask, TaskPriority, TaskStatus } from '../../shared/types';

interface KanbanBoardProps {
  idea: IdeaDetail;
  onAddTask: (payload: {
    title: string;
    description?: string;
    phase?: string;
    priority?: TaskPriority;
    estimatedHours?: number;
  }) => Promise<void>;
  onSuggestTasks: () => Promise<void>;
  onUpdateTask: (taskId: string, patch: Partial<{ status: TaskStatus; priority: TaskPriority }>) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

const COLUMNS: Array<{ status: TaskStatus; label: string; accent: string }> = [
  { status: 'backlog', label: 'Backlog', accent: '#94a3b8' },
  { status: 'in_progress', label: 'In Progress', accent: '#22d3ee' },
  { status: 'review', label: 'Review', accent: '#f59e0b' },
  { status: 'done', label: 'Shipped', accent: '#10b981' },
];

export function KanbanBoard({
  idea,
  onAddTask,
  onSuggestTasks,
  onUpdateTask,
  onDeleteTask,
}: KanbanBoardProps) {
  const [title, setTitle] = useState('');
  const [phase, setPhase] = useState('Week 1: Foundation');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [hours, setHours] = useState(4);
  const [phaseFilter, setPhaseFilter] = useState('all');
  const [isSuggesting, setIsSuggesting] = useState(false);

  const phases = Array.from(new Set(idea.tasks.map((t) => t.phase)));
  const visibleTasks = phaseFilter === 'all' ? idea.tasks : idea.tasks.filter((t) => t.phase === phaseFilter);

  const doneCount = idea.tasks.filter((t) => t.status === 'done').length;
  const totalHours = idea.tasks.reduce((sum, t) => sum + t.estimatedHours, 0);
  const pct = idea.tasks.length > 0 ? Math.round((doneCount / idea.tasks.length) * 100) : 0;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onAddTask({
      title: title.trim(),
      phase,
      priority,
      estimatedHours: Number(hours) || 4,
    });
    setTitle('');
  };

  const handleSuggest = async () => {
    setIsSuggesting(true);
    try {
      await onSuggestTasks();
    } finally {
      setIsSuggesting(false);
    }
  };

  const shiftStatus = async (task: RoadmapTask, dir: -1 | 1) => {
    const order: TaskStatus[] = ['backlog', 'in_progress', 'review', 'done'];
    const idx = order.indexOf(task.status);
    const next = order[idx + dir];
    if (next) {
      await onUpdateTask(task.id, { status: next });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Progress & Controls */}
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: '1 1 260px' }}>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Execution Progress</div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem' }}>
              {doneCount}/{idea.tasks.length} Shipped ({pct}%) · {totalHours}h Est.
            </div>
          </div>
          <div
            style={{
              flex: '1 1 120px',
              maxInlineSize: '220px',
              blockSize: '8px',
              borderRadius: '999px',
              background: 'rgba(148,163,184,0.16)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                inlineSize: `${pct}%`,
                blockSize: '100%',
                background: 'linear-gradient(90deg, #7c5cff, #10b981)',
                transition: 'width 0.25s ease',
              }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <select
            className="select"
            style={{ inlineSize: 'auto' }}
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            aria-label="Filter tasks by phase"
          >
            <option value="all">All Phases</option>
            {phases.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-accent" disabled={isSuggesting} onClick={handleSuggest}>
            <Sparkles size={14} /> {isSuggesting ? 'Generating...' : 'AI Suggest Next Tasks'}
          </button>
        </div>
      </div>

      {/* Add Task Inline */}
      <form
        onSubmit={handleAdd}
        className="card"
        style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}
      >
        <input
          className="input"
          style={{ flex: '2 1 240px' }}
          placeholder="Add roadmap task (e.g. 'Add webhook signature verification')..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <select className="select" style={{ flex: '1 1 160px' }} value={phase} onChange={(e) => setPhase(e.target.value)}>
          <option value="Week 1: Foundation">Week 1: Foundation</option>
          <option value="Week 2: Core AI">Week 2: Core AI</option>
          <option value="Week 3: UX & Polish">Week 3: UX & Polish</option>
          <option value="Week 4: Launch">Week 4: Launch</option>
        </select>
        <select
          className="select"
          style={{ flex: '0 1 115px' }}
          value={priority}
          onChange={(e) => setPriority(e.target.value as TaskPriority)}
        >
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <input
          className="input"
          type="number"
          min={1}
          max={100}
          style={{ inlineSize: '76px' }}
          value={hours}
          onChange={(e) => setHours(Number(e.target.value))}
          aria-label="Estimated hours"
        />
        <button type="submit" className="btn btn-primary" disabled={!title.trim()}>
          <Plus size={14} /> Add Task
        </button>
      </form>

      {/* 4 Columns */}
      <div className="kanban-grid">
        {COLUMNS.map((col) => {
          const items = visibleTasks.filter((t) => t.status === col.status);
          return (
            <div key={col.status} className="kanban-col">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, fontSize: '0.84rem', color: col.accent }}>{col.label}</span>
                <span className="badge">{items.length}</span>
              </div>

              {items.map((task) => (
                <div key={task.id} className="kanban-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                    <span className={`badge badge-${task.priority}`}>{task.priority}</span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                      <Clock size={11} /> {task.estimatedHours}h
                    </span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.83rem', lineHeight: 1.35 }}>{task.title}</div>
                  {task.description && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                      {task.description}
                    </div>
                  )}
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{task.phase}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlockStart: '0.25rem' }}>
                    <div style={{ display: 'flex', gap: '0.3rem' }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ padding: '0.2rem 0.45rem' }}
                        disabled={task.status === 'backlog'}
                        onClick={() => shiftStatus(task, -1)}
                        aria-label="Move task left"
                      >
                        <ArrowLeft size={12} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ padding: '0.2rem 0.45rem' }}
                        disabled={task.status === 'done'}
                        onClick={() => shiftStatus(task, 1)}
                        aria-label="Move task right"
                      >
                        <ArrowRight size={12} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ padding: '0.2rem 0.45rem', color: '#fda4af' }}
                      onClick={() => onDeleteTask(task.id)}
                      aria-label="Delete task"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
