import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  DollarSign,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import type { IdeaDetail } from '../../shared/types';
import { RadarChart } from './RadarChart';

interface BlueprintViewProps {
  idea: IdeaDetail;
  isRemixing: boolean;
  onRemix: (lens: string) => Promise<void>;
}

const PRESET_LENSES = [
  '10x Simpler Weekend MVP',
  'B2B Enterprise SaaS',
  'Real-Time Multiplayer',
  'Edge / Offline-First AI',
];

export function BlueprintView({ idea, isRemixing, onRemix }: BlueprintViewProps) {
  const [customLens, setCustomLens] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customLens.trim() || isRemixing) return;
    const lens = customLens.trim();
    setCustomLens('');
    await onRemix(lens);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="pitch-banner">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
            marginBlockEnd: '0.5rem',
          }}
        >
          <span className="badge" style={{ color: '#c4b5fd', borderColor: 'rgba(124,92,255,0.45)' }}>
            <Sparkles size={12} /> 60-Second Pitch Hook
          </span>
          <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
            Original Spark: “{idea.rawPrompt.slice(0, 95)}{idea.rawPrompt.length > 95 ? '...' : ''}”
          </span>
        </div>
        <p style={{ margin: 0, fontSize: '1.03rem', fontWeight: 500, lineHeight: 1.5 }}>
          {idea.blueprint.pitchHook}
        </p>
      </div>

      {/* AI Pivot / Remix Bar */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.88rem' }}>
            <RefreshCw size={15} className={isRemixing ? 'spin' : ''} style={{ color: 'var(--accent-secondary)' }} />
            AI Pivot & Remix Studio
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {PRESET_LENSES.map((lens) => (
              <button
                key={lens}
                type="button"
                className="chip-btn"
                disabled={isRemixing}
                onClick={() => onRemix(lens)}
              >
                {lens}
              </button>
            ))}
          </div>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.55rem' }}>
          <input
            className="input"
            placeholder="Custom remix lens (e.g. 'Make it open-source CLI first' or 'Add usage-based pricing')..."
            value={customLens}
            onChange={(e) => setCustomLens(e.target.value)}
            disabled={isRemixing}
          />
          <button type="submit" className="btn btn-accent" disabled={isRemixing || customLens.trim().length < 3}>
            <Sparkles size={14} /> {isRemixing ? 'Remixing...' : 'Remix'}
          </button>
        </form>
      </div>

      <div className="blueprint-grid">
        <div className="card col-7" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div>
            <h2 className="card-title">
              <Target size={16} style={{ color: 'var(--accent-rose)' }} /> Problem Statement
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.6 }}>
              {idea.blueprint.problem}
            </p>
          </div>
          <div>
            <h2 className="card-title">
              <Layers size={16} style={{ color: 'var(--accent-secondary)' }} /> Solution Thesis
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.6 }}>
              {idea.blueprint.solutionThesis}
            </p>
          </div>
          <div>
            <h2 className="card-title">
              <ShieldCheck size={16} style={{ color: 'var(--accent-emerald)' }} /> Unfair Wedge & Differentiation
            </h2>
            <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: '0.88rem', lineHeight: 1.6 }}>
              {idea.blueprint.uniqueAngle}
            </p>
          </div>
        </div>

        <div className="card col-5">
          <h2 className="card-title">Viability Radar</h2>
          <RadarChart scores={idea.scores} />
        </div>

        <div className="card col-6">
          <h2 className="card-title">
            <Users size={16} style={{ color: '#a78bfa' }} /> Target Audience
          </h2>
          <ul style={{ margin: 0, paddingInlineStart: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
            {idea.blueprint.targetAudience.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>

          <h2 className="card-title" style={{ marginBlockStart: '1.1rem' }}>
            <DollarSign size={16} style={{ color: 'var(--accent-emerald)' }} /> Monetization Model
          </h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.86rem', lineHeight: 1.55 }}>
            {idea.blueprint.monetization}
          </p>
        </div>

        <div className="card col-6">
          <h2 className="card-title">
            <Cpu size={16} style={{ color: 'var(--accent-secondary)' }} /> Recommended Stack
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBlockEnd: '1rem' }}>
            {idea.blueprint.techStack.map((tech, idx) => (
              <span key={idx} className="badge" style={{ color: '#e2e8f0', borderColor: 'rgba(34,211,238,0.28)' }}>
                {tech}
              </span>
            ))}
          </div>

          <h2 className="card-title">
            <CheckCircle2 size={16} style={{ color: 'var(--accent-emerald)' }} /> v1 MVP Scope
          </h2>
          <ul style={{ margin: 0, paddingInlineStart: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
            {idea.blueprint.mvpScope.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="card col-12">
          <h2 className="card-title">
            <AlertTriangle size={16} style={{ color: 'var(--accent-amber)' }} /> Risk & Mitigation Matrix
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '0.75rem' }}>
            {idea.blueprint.risks.map((item, idx) => (
              <div
                key={idx}
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '10px',
                  padding: '0.85rem',
                  background: 'rgba(9, 11, 18, 0.45)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <span className={`badge badge-${item.severity}`}>{item.severity.toUpperCase()} RISK</span>
                </div>
                <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{item.risk}</div>
                <div style={{ fontSize: '0.81rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  <strong style={{ color: '#6ee7b7' }}>Mitigation:</strong> {item.mitigation}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
