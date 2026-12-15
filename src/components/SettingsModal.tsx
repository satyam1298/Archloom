import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, KeyRound, Settings2, X } from 'lucide-react';
import type { AiSettingsStatus } from '../../shared/types';
import { api } from '../api';

interface SettingsModalProps {
  open: boolean;
  status: AiSettingsStatus;
  onClose: () => void;
  onUpdated: (next: AiSettingsStatus) => void;
}

export function SettingsModal({ open, status, onClose, onUpdated }: SettingsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [model, setModel] = useState(status.model);
  const [preferredEngine, setPreferredEngine] = useState<'auto' | 'local-studio'>(status.preferredEngine);
  const [testState, setTestState] = useState<{ type: 'idle' | 'ok' | 'err'; msg: string }>({
    type: 'idle',
    msg: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setModel(status.model);
    setPreferredEngine(status.preferredEngine);
  }, [status]);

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
    setTestState({ type: 'idle', msg: '' });
    onClose();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: { apiKey?: string; model?: string; preferredEngine?: 'auto' | 'local-studio' } = {
        model,
        preferredEngine,
      };
      if (apiKeyInput.trim()) {
        payload.apiKey = apiKeyInput.trim();
      }
      const next = await api.updateAiSettings(payload);
      onUpdated(next);
      setApiKeyInput('');
      setTestState({ type: 'ok', msg: `Saved! Active engine: ${next.activeEngine}` });
    } catch (err) {
      setTestState({ type: 'err', msg: err instanceof Error ? err.message : 'Failed to save settings' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setSaving(true);
    setTestState({ type: 'idle', msg: '' });
    try {
      if (apiKeyInput.trim()) {
        const next = await api.updateAiSettings({ apiKey: apiKeyInput.trim(), model, preferredEngine });
        onUpdated(next);
        setApiKeyInput('');
      }
      const res = await api.testAiConnection();
      setTestState({ type: 'ok', msg: `Connected to ${res.model}: ${res.reply}` });
    } catch (err) {
      setTestState({ type: 'err', msg: err instanceof Error ? err.message : 'Connection failed' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-dialog-title"
      closedby="any"
      onClose={handleClose}
    >
      <div className="dialog-header">
        <h1 id="settings-dialog-title">
          <Settings2 size={18} style={{ color: 'var(--accent-primary)' }} />
          AI Engine & Gemini Configuration
        </h1>
        <button type="button" className="btn btn-sm" onClick={handleClose} aria-label="Close modal">
          <X size={15} />
        </button>
      </div>

      <form onSubmit={handleSave}>
        <div className="dialog-body">
          <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Current Engine Status</div>
              <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
                {status.hasApiKey
                  ? `API Key configured (${status.maskedKey})`
                  : 'No GEMINI_API_KEY set — running built-in Local Studio Demo Engine'}
              </div>
            </div>
            <span className={`badge ${status.activeEngine === 'gemini' ? 'badge-gemini' : 'badge-demo'}`}>
              {status.activeEngine === 'gemini' ? 'LIVE GEMINI' : 'DEMO ENGINE'}
            </span>
          </div>

          <div>
            <label className="field-label" htmlFor="gemini-key-input">
              Google Gemini API Key (stored in server runtime memory)
            </label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <KeyRound size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              <input
                id="gemini-key-input"
                type="password"
                className="input"
                autoFocus
                placeholder={status.hasApiKey ? 'Enter new key to replace existing...' : 'AIza...'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label className="field-label" htmlFor="gemini-model-select">
                Gemini Model
              </label>
              <select
                id="gemini-model-select"
                className="select"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              >
                {status.availableModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="field-label" htmlFor="engine-mode-select">
                Routing Mode
              </label>
              <select
                id="engine-mode-select"
                className="select"
                value={preferredEngine}
                onChange={(e) => setPreferredEngine(e.target.value as 'auto' | 'local-studio')}
              >
                <option value="auto">Auto (Gemini when key present)</option>
                <option value="local-studio">Force Local Studio Demo Engine</option>
              </select>
            </div>
          </div>

          {testState.type !== 'idle' && (
            <div
              style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                fontSize: '0.82rem',
                border: `1px solid ${testState.type === 'ok' ? 'rgba(16,185,129,0.45)' : 'rgba(244,63,94,0.45)'}`,
                background: testState.type === 'ok' ? 'rgba(16,185,129,0.12)' : 'rgba(244,63,94,0.12)',
                color: testState.type === 'ok' ? '#6ee7b7' : '#fda4af',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              {testState.type === 'ok' && <CheckCircle2 size={15} />}
              {testState.msg}
            </div>
          )}
        </div>

        <div className="dialog-footer">
          <button type="button" className="btn btn-accent" onClick={handleTest} disabled={saving}>
            Test Gemini Connection
          </button>
          <button type="button" className="btn" onClick={handleClose}>
            Close
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            Save Config
          </button>
        </div>
      </form>
    </dialog>
  );
}
