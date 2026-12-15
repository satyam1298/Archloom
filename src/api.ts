import type {
  AiSettingsStatus,
  ArchitectureEdge,
  ArchitectureNode,
  CopilotMessage,
  CopilotPersona,
  GenerateIdeaInput,
  IdeaDetail,
  IdeaSnapshot,
  IdeaStage,
  IdeaSummary,
  NodeLayer,
  RoadmapTask,
  TaskPriority,
  TaskStatus,
} from '../shared/types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getAiSettings(): Promise<AiSettingsStatus> {
    return requestJson('/api/settings/ai');
  },

  updateAiSettings(payload: {
    apiKey?: string;
    model?: string;
    preferredEngine?: 'auto' | 'local-studio';
  }): Promise<AiSettingsStatus> {
    return requestJson('/api/settings/ai', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  testAiConnection(): Promise<{ ok: boolean; reply?: string; model?: string; error?: string }> {
    return requestJson('/api/settings/test-ai', { method: 'POST' });
  },

  listIdeas(search?: string, stage?: string): Promise<{ ideas: IdeaSummary[] }> {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (stage && stage !== 'all') params.set('stage', stage);
    const qs = params.toString();
    return requestJson(`/api/ideas${qs ? `?${qs}` : ''}`);
  },

  getIdea(id: string): Promise<{ idea: IdeaDetail }> {
    return requestJson(`/api/ideas/${encodeURIComponent(id)}`);
  },

  generateIdea(input: GenerateIdeaInput): Promise<{ idea: IdeaDetail; fallbackReason?: string }> {
    return requestJson('/api/ideas/generate', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateIdeaMeta(
    id: string,
    patch: Partial<{ title: string; tagline: string; stage: IdeaStage; category: string }>
  ): Promise<{ idea: IdeaDetail }> {
    return requestJson(`/api/ideas/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  deleteIdea(id: string): Promise<{ ok: boolean }> {
    return requestJson(`/api/ideas/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  remixIdea(id: string, lens: string): Promise<{ idea: IdeaDetail; fallbackReason?: string }> {
    return requestJson(`/api/ideas/${encodeURIComponent(id)}/remix`, {
      method: 'POST',
      body: JSON.stringify({ lens }),
    });
  },

  async exportMarkdown(id: string): Promise<string> {
    const res = await fetch(`/api/ideas/${encodeURIComponent(id)}/export?format=markdown`);
    if (!res.ok) throw new Error('Failed to export Markdown');
    return res.text();
  },

  addNode(
    ideaId: string,
    payload: {
      label: string;
      layer: NodeLayer;
      description: string;
      tech: string;
      x: number;
      y: number;
      connectFromNodeId?: string;
      edgeLabel?: string;
    }
  ): Promise<{ node: ArchitectureNode; idea: IdeaDetail }> {
    return requestJson(`/api/ideas/${encodeURIComponent(ideaId)}/architecture/nodes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  suggestNode(ideaId: string): Promise<{
    node: ArchitectureNode;
    idea: IdeaDetail;
    engine: string;
    fallbackReason?: string;
  }> {
    return requestJson(`/api/ideas/${encodeURIComponent(ideaId)}/architecture/suggest`, {
      method: 'POST',
    });
  },

  updateNode(
    ideaId: string,
    nodeId: string,
    patch: Partial<{ label: string; layer: NodeLayer; description: string; tech: string; x: number; y: number }>
  ): Promise<{ node: ArchitectureNode }> {
    return requestJson(
      `/api/ideas/${encodeURIComponent(ideaId)}/architecture/nodes/${encodeURIComponent(nodeId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  deleteNode(ideaId: string, nodeId: string): Promise<{ ok: boolean; idea: IdeaDetail }> {
    return requestJson(
      `/api/ideas/${encodeURIComponent(ideaId)}/architecture/nodes/${encodeURIComponent(nodeId)}`,
      { method: 'DELETE' }
    );
  },

  addEdge(
    ideaId: string,
    payload: { sourceId: string; targetId: string; label: string }
  ): Promise<{ edge: ArchitectureEdge; idea: IdeaDetail }> {
    return requestJson(`/api/ideas/${encodeURIComponent(ideaId)}/architecture/edges`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteEdge(ideaId: string, edgeId: string): Promise<{ ok: boolean }> {
    return requestJson(
      `/api/ideas/${encodeURIComponent(ideaId)}/architecture/edges/${encodeURIComponent(edgeId)}`,
      { method: 'DELETE' }
    );
  },

  addTask(
    ideaId: string,
    payload: {
      title: string;
      description?: string;
      phase?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      estimatedHours?: number;
    }
  ): Promise<{ task: RoadmapTask }> {
    return requestJson(`/api/ideas/${encodeURIComponent(ideaId)}/tasks`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  suggestTasks(ideaId: string): Promise<{ tasks: RoadmapTask[]; engine: string; fallbackReason?: string }> {
    return requestJson(`/api/ideas/${encodeURIComponent(ideaId)}/tasks/suggest`, {
      method: 'POST',
    });
  },

  updateTask(
    ideaId: string,
    taskId: string,
    patch: Partial<{
      title: string;
      description: string;
      phase: string;
      status: TaskStatus;
      priority: TaskPriority;
      estimatedHours: number;
    }>
  ): Promise<{ task: RoadmapTask }> {
    return requestJson(
      `/api/ideas/${encodeURIComponent(ideaId)}/tasks/${encodeURIComponent(taskId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    );
  },

  deleteTask(ideaId: string, taskId: string): Promise<{ ok: boolean }> {
    return requestJson(
      `/api/ideas/${encodeURIComponent(ideaId)}/tasks/${encodeURIComponent(taskId)}`,
      { method: 'DELETE' }
    );
  },

  createSnapshot(ideaId: string, versionLabel: string, summary: string): Promise<{ snapshot: IdeaSnapshot }> {
    return requestJson(`/api/ideas/${encodeURIComponent(ideaId)}/snapshots`, {
      method: 'POST',
      body: JSON.stringify({ versionLabel, summary }),
    });
  },

  restoreSnapshot(ideaId: string, snapshotId: string): Promise<{ idea: IdeaDetail }> {
    return requestJson(
      `/api/ideas/${encodeURIComponent(ideaId)}/snapshots/${encodeURIComponent(snapshotId)}/restore`,
      { method: 'POST' }
    );
  },

  clearCopilot(ideaId: string): Promise<{ ok: boolean }> {
    return requestJson(`/api/ideas/${encodeURIComponent(ideaId)}/copilot`, {
      method: 'DELETE',
    });
  },

  async streamCopilot(
    ideaId: string,
    payload: { message: string; persona: CopilotPersona },
    handlers: {
      onUserMessage?: (msg: CopilotMessage) => void;
      onDelta: (text: string) => void;
      onDone: (res: { assistantMessage: CopilotMessage; engine: string; fallbackReason?: string }) => void;
      onError: (err: string) => void;
    }
  ): Promise<void> {
    const res = await fetch(`/api/ideas/${encodeURIComponent(ideaId)}/copilot/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok || !res.body) {
      const errData = await res.json().catch(() => ({}));
      throw new Error((errData as { error?: string }).error || 'Failed to stream response');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let currentEvent = 'message';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          const raw = line.slice(5).trim();
          if (!raw) continue;
          try {
            const parsed = JSON.parse(raw);
            if (currentEvent === 'meta' && parsed.userMessage) {
              handlers.onUserMessage?.(parsed.userMessage as CopilotMessage);
            } else if (currentEvent === 'delta' && typeof parsed.text === 'string') {
              handlers.onDelta(parsed.text);
            } else if (currentEvent === 'done') {
              handlers.onDone(parsed);
            } else if (currentEvent === 'error') {
              handlers.onError(parsed.error || 'Stream error');
            }
          } catch {
            // ignore partial JSON frames
          }
        }
      }
    }
  },
};
