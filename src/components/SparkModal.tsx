import { useEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { GenerateIdeaInput } from '../../shared/types';

interface SparkModalProps {
  open: boolean;
  isGenerating: boolean;
  onClose: () => void;
  onGenerate: (input: GenerateIdeaInput) => Promise<void>;
}

const STARTER_SPARKS = [
  'An AI memory palace that turns messy voice notes and screenshots into a searchable personal knowledge graph',
  'A collaborative incident simulator that replays real production outages as interactive team drills',
  'A hyper-local neighborhood tool-sharing & repair co-op app with AI diagnostics for broken appliances',
];

export function SparkModal({ open, isGenerating, onClose, onGenerate }: SparkModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [prompt, setPrompt] = useState('');
  const [constraints, setConstraints] = useState('');
  const [teamMode, setTeamMode] = useState<'solo' | 'small-team' | 'enterprise'>('solo');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim().length < 5) {
      setError('Please describe your creative idea in at least a short sentence.');
      return;
    }
    setError(null);
    try {
      await onGenerate({
        prompt: prompt.trim(),
        constraints: constraints.trim() || undefined,
        teamMode,
      });
      setPrompt('');
      setConstraints('');
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="spark-dialog-title"
      closedby={isGenerating ? 'none' : 'any'}
      onClose={handleClose}
      onCancel={(e) => {
        if (isGenerating) e.preventDefault();
      }}
    >
      <div className="dialog-header">
        <h1 id="spark-dialog-title">
          <Sparkles size={18} style={{ color: 'var(--accent-secondary)' }} />
          New AI Idea Spark
        </h1>
        <button
          type="button"
          className="btn btn-sm"
          onClick={handleClose}
          disabled={isGenerating}
          aria-label="Close modal"
        >
          <X size={15} />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="dialog-body">
          <div>
            <label className="field-label" htmlFor="spark-prompt-input">
              Describe your creative software or product idea
            </label>
            <textarea
              id="spark-prompt-input"
              className="textarea"
              rows={4}
              autoFocus
              required
              placeholder="e.g. A multiplayer AI music stem studio where indie filmmakers score scenes in real time..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={isGenerating}
            />
          </div>

          <div>
            <span className="field-label">Need inspiration? Try one click:</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {STARTER_SPARKS.map((spark, i) => (
                <button
                  key={i}
                  type="button"
                  className="chip-btn"
                  style={{ textAlign: 'start', borderRadius: '8px', padding: '0.45rem 0.65rem' }}
                  onClick={() => setPrompt(spark)}
                  disabled={isGenerating}
                >
                  “{spark}”
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="field-label" htmlFor="spark-team-mode">
                Build Scope
              </label>
              <select
                id="spark-team-mode"
                className="select"
                value={teamMode}
                onChange={(e) => setTeamMode(e.target.value as 'solo' | 'small-team' | 'enterprise')}
                disabled={isGenerating}
              >
                <option value="solo">Solo Founder / Weekend MVP</option>
                <option value="small-team">Small Product Pod (2–5)</option>
                <option value="enterprise">Enterprise / Regulated</option>
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="spark-constraints">
                Optional Constraints
              </label>
              <input
                id="spark-constraints"
                className="input"
                placeholder="e.g. Privacy-first, under $20/mo infra"
                value={constraints}
                onChange={(e) => setConstraints(e.target.value)}
                disabled={isGenerating}
              />
            </div>
          </div>

          {error && (
            <div style={{ color: '#fda4af', fontSize: '0.82rem', fontWeight: 500 }}>{error}</div>
          )}
        </div>

        <div className="dialog-footer">
          <button type="button" className="btn" onClick={handleClose} disabled={isGenerating}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isGenerating || prompt.trim().length < 5}>
            <Sparkles size={15} /> {isGenerating ? 'Synthesizing Blueprint...' : 'Forge Full-Stack Blueprint'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
