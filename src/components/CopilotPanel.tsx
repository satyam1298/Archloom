import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, Trash2 } from 'lucide-react';
import type { CopilotPersona, IdeaDetail } from '../../shared/types';

interface CopilotPanelProps {
  idea: IdeaDetail;
  activePersona: CopilotPersona;
  onPersonaChange: (p: CopilotPersona) => void;
  streamingText: string;
  isStreaming: boolean;
  onSend: (message: string) => Promise<void>;
  onClear: () => Promise<void>;
}

const PERSONAS: Array<{ id: CopilotPersona; label: string; hint: string }> = [
  { id: 'strategist', label: 'Strategist', hint: 'Sharpen wedge & MVP' },
  { id: 'architect', label: 'Architect', hint: 'APIs, DB & scaling' },
  { id: 'critic', label: 'VC Critic', hint: 'Expose blind spots' },
  { id: 'growth', label: 'Growth', hint: 'First 100 users' },
];

const QUICK_PROMPTS: Record<CopilotPersona, string[]> = {
  strategist: ['Cut my MVP to 7 days', 'What is the killer aha moment?'],
  architect: ['Where are my scaling bottlenecks?', 'Review the SQLite/API boundaries'],
  critic: ['Roast this idea brutally', 'Why might users churn after day 1?'],
  growth: ['Write a 2-sentence launch post', 'Design a built-in viral loop'],
};

function renderSimpleMarkdown(text: string) {
  const lines = text.split(/\r?\n/);
  return lines.map((line, idx) => {
    if (line.startsWith('### ')) {
      return <h3 key={idx}>{line.slice(4)}</h3>;
    }
    if (line.startsWith('> ')) {
      return <blockquote key={idx}>{renderInline(line.slice(2))}</blockquote>;
    }
    if (/^[-*]\s+/.test(line)) {
      return (
        <div key={idx} style={{ paddingInlineStart: '0.75rem', marginBlock: '0.2rem' }}>
          • {renderInline(line.replace(/^[-*]\s+/, ''))}
        </div>
      );
    }
    if (/^\d+\.\s+/.test(line)) {
      return (
        <div key={idx} style={{ paddingInlineStart: '0.5rem', marginBlock: '0.2rem' }}>
          {renderInline(line)}
        </div>
      );
    }
    if (!line.trim()) {
      return <div key={idx} style={{ blockSize: '0.35rem' }} />;
    }
    return <p key={idx}>{renderInline(line)}</p>;
  });
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_]+_|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('_') && part.endsWith('_')) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.78rem',
            background: 'rgba(255,255,255,0.08)',
            padding: '0.1rem 0.3rem',
            borderRadius: '4px',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export function CopilotPanel({
  idea,
  activePersona,
  onPersonaChange,
  streamingText,
  isStreaming,
  onSend,
  onClear,
}: CopilotPanelProps) {
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  const personaMessages = idea.messages.filter((m) => m.persona === activePersona);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [personaMessages.length, streamingText]);

  const submit = async (text: string) => {
    if (!text.trim() || isStreaming) return;
    setInput('');
    await onSend(text.trim());
  };

  return (
    <aside className="copilot-panel" aria-label="AI Co-Pilot">
      <div className="copilot-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.92rem' }}>
            <Bot size={16} style={{ color: 'var(--accent-secondary)' }} />
            AI Co-Pilot
          </div>
          {idea.messages.length > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onClear}
              title="Clear conversation history for this project"
              style={{ padding: '0.25rem 0.5rem' }}
            >
              <Trash2 size={12} /> Clear
            </button>
          )}
        </div>

        <div className="persona-pills" role="tablist" aria-label="AI Co-Pilot Persona">
          {PERSONAS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={activePersona === p.id}
              className={`persona-pill ${activePersona === p.id ? 'active' : ''}`}
              onClick={() => onPersonaChange(p.id)}
              title={p.hint}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="copilot-messages" ref={listRef}>
        {personaMessages.length === 0 && !isStreaming && (
          <div
            className="card"
            style={{
              background: 'rgba(124, 92, 255, 0.08)',
              borderColor: 'rgba(124, 92, 255, 0.25)',
              fontSize: '0.82rem',
              lineHeight: 1.5,
              color: 'var(--text-secondary)',
            }}
          >
            <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBlockEnd: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Sparkles size={14} style={{ color: 'var(--accent-secondary)' }} />
              {PERSONAS.find((p) => p.id === activePersona)?.label} Mode Active
            </div>
            Ask anything about <strong>{idea.title}</strong>. Multi-turn context and your architecture graph are synced automatically.
          </div>
        )}

        {personaMessages.map((msg) => (
          <div key={msg.id} className={`chat-bubble ${msg.role}`}>
            <div className="chat-meta">
              <span>{msg.role === 'user' ? 'You' : PERSONAS.find((p) => p.id === msg.persona)?.label}</span>
              {msg.tokensUsed > 0 && <span>{msg.tokensUsed} tok</span>}
            </div>
            <div className="markdown-prose">{renderSimpleMarkdown(msg.content)}</div>
          </div>
        ))}

        {isStreaming && (
          <div className="chat-bubble assistant">
            <div className="chat-meta">
              <span>{PERSONAS.find((p) => p.id === activePersona)?.label}</span>
              <span style={{ color: '#67e8f9' }}>streaming...</span>
            </div>
            <div className="markdown-prose">
              {streamingText ? renderSimpleMarkdown(streamingText) : <span style={{ color: 'var(--text-muted)' }}>Thinking...</span>}
            </div>
          </div>
        )}
      </div>

      <form
        className="copilot-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(input);
        }}
      >
        <div className="quick-prompts">
          {QUICK_PROMPTS[activePersona].map((q) => (
            <button
              key={q}
              type="button"
              className="chip-btn"
              disabled={isStreaming}
              onClick={() => submit(q)}
            >
              {q}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.45rem' }}>
          <input
            className="input"
            placeholder={`Ask the ${PERSONAS.find((p) => p.id === activePersona)?.label}...`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isStreaming}
          />
          <button type="submit" className="btn btn-primary" disabled={isStreaming || !input.trim()} aria-label="Send message">
            <Send size={14} />
          </button>
        </div>
      </form>
    </aside>
  );
}
