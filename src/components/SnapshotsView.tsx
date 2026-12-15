import { useState } from 'react';
import { History, RotateCcw, Save } from 'lucide-react';
import type { IdeaDetail } from '../../shared/types';

interface SnapshotsViewProps {
  idea: IdeaDetail;
  onCreateSnapshot: (versionLabel: string, summary: string) => Promise<void>;
  onRestoreSnapshot: (snapshotId: string) => Promise<void>;
}

export function SnapshotsView({
  idea,
  onCreateSnapshot,
  onRestoreSnapshot,
}: SnapshotsViewProps) {
  const [label, setLabel] = useState(`v${idea.snapshots.length + 1}.0`);
  const [summary, setSummary] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateSnapshot(
      label.trim() || `v${idea.snapshots.length + 1}.0`,
      summary.trim() || 'Manual studio checkpoint'
    );
    setSummary('');
    setLabel(`v${idea.snapshots.length + 2}.0`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <form
        onSubmit={handleSave}
        className="card"
        style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}
      >
        <input
          className="input"
          style={{ inlineSize: '140px' }}
          placeholder="v2.0"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <input
          className="input"
          style={{ flex: '1 1 260px' }}
          placeholder="Checkpoint summary (e.g. 'Before B2B pricing pivot')..."
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          <Save size={14} /> Save Snapshot
        </button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        {idea.snapshots.map((snap) => (
          <div
            key={snap.id}
            className="card"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <History size={18} style={{ color: 'var(--accent-secondary)' }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  <span className="badge" style={{ marginInlineEnd: '0.5rem', color: '#67e8f9' }}>
                    {snap.versionLabel}
                  </span>
                  {snap.summary}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBlockStart: '0.2rem' }}>
                  Captured {new Date(snap.createdAt).toLocaleString()}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-sm"
              disabled={busyId === snap.id}
              onClick={async () => {
                setBusyId(snap.id);
                try {
                  await onRestoreSnapshot(snap.id);
                } finally {
                  setBusyId(null);
                }
              }}
            >
              <RotateCcw size={13} /> {busyId === snap.id ? 'Restoring...' : 'Restore'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
