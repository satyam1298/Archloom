import type {
  AiSettingsStatus,
  Blueprint,
  CopilotPersona,
  GenerateIdeaInput,
  IdeaDetail,
  NodeLayer,
  TaskPriority,
  ViabilityScores,
} from '../../shared/types.js';
import type { GeneratedIdeaBundle } from '../db.js';
import { AVAILABLE_GEMINI_MODELS, DEFAULT_GEMINI_MODEL, GeminiEngine } from './geminiEngine.js';
import {
  buildLocalCopilotReply,
  generateIdeaLocally,
  remixIdeaLocally,
  suggestNodeLocally,
  suggestTasksLocally,
} from './localEngine.js';

export class AiOrchestrator {
  public readonly gemini: GeminiEngine;
  private preferredEngine: 'auto' | 'local-studio' = 'auto';

  constructor(gemini = new GeminiEngine()) {
    this.gemini = gemini;
  }

  public getStatus(): AiSettingsStatus {
    const hasApiKey = this.gemini.isConfigured();
    const activeEngine =
      this.preferredEngine === 'auto' && hasApiKey ? 'gemini' : 'local-studio';
    return {
      hasApiKey,
      maskedKey: this.gemini.getMaskedKey(),
      activeEngine,
      preferredEngine: this.preferredEngine,
      model: this.gemini.getModel(),
      availableModels: AVAILABLE_GEMINI_MODELS,
    };
  }

  public updateSettings(opts: {
    apiKey?: string;
    model?: string;
    preferredEngine?: 'auto' | 'local-studio';
  }): AiSettingsStatus {
    if (opts.apiKey !== undefined || opts.model !== undefined) {
      this.gemini.updateConfig({ apiKey: opts.apiKey, model: opts.model });
    }
    if (opts.preferredEngine !== undefined) {
      this.preferredEngine = opts.preferredEngine;
    }
    return this.getStatus();
  }

  private shouldUseGemini(): boolean {
    return this.preferredEngine === 'auto' && this.gemini.isConfigured();
  }

  public async generateIdea(input: GenerateIdeaInput): Promise<{
    bundle: GeneratedIdeaBundle;
    fallbackReason?: string;
  }> {
    if (this.shouldUseGemini()) {
      try {
        const bundle = await this.gemini.generateIdeaBundle(input);
        return { bundle };
      } catch (err) {
        if (this.gemini.getModel() !== DEFAULT_GEMINI_MODEL) {
          try {
            const bundle = await this.gemini.generateIdeaBundle(input, DEFAULT_GEMINI_MODEL);
            return {
              bundle,
              fallbackReason: `Switched to ${DEFAULT_GEMINI_MODEL} after ${this.gemini.getModel()} failed`,
            };
          } catch {
            // Fall through to local engine
          }
        }
        const reason = err instanceof Error ? err.message : 'Gemini request failed';
        return { bundle: generateIdeaLocally(input), fallbackReason: reason };
      }
    }
    return { bundle: generateIdeaLocally(input) };
  }

  public async remixIdea(
    existing: IdeaDetail,
    lens: string
  ): Promise<{
    result: {
      title: string;
      tagline: string;
      category: string;
      aiMode: 'gemini' | 'local-studio';
      blueprint: Blueprint;
      scores: ViabilityScores;
    };
    fallbackReason?: string;
  }> {
    if (this.shouldUseGemini()) {
      try {
        const result = await this.gemini.remixIdea(existing, lens);
        return { result };
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Gemini remix failed';
        return { result: remixIdeaLocally(existing, lens), fallbackReason: reason };
      }
    }
    return { result: remixIdeaLocally(existing, lens) };
  }

  public async suggestArchitectureNode(idea: IdeaDetail): Promise<{
    node: {
      label: string;
      layer: NodeLayer;
      description: string;
      tech: string;
      x: number;
      y: number;
      connectFromNodeId?: string;
      edgeLabel: string;
    };
    engine: 'gemini' | 'local-studio';
    fallbackReason?: string;
  }> {
    if (this.shouldUseGemini()) {
      try {
        const node = await this.gemini.suggestArchitectureNode(idea);
        return { node, engine: 'gemini' };
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Gemini architecture suggestion failed';
        return { node: suggestNodeLocally(idea), engine: 'local-studio', fallbackReason: reason };
      }
    }
    return { node: suggestNodeLocally(idea), engine: 'local-studio' };
  }

  public async suggestNextTasks(idea: IdeaDetail): Promise<{
    tasks: Array<{
      title: string;
      description: string;
      phase: string;
      priority: TaskPriority;
      estimatedHours: number;
    }>;
    engine: 'gemini' | 'local-studio';
    fallbackReason?: string;
  }> {
    if (this.shouldUseGemini()) {
      try {
        const tasks = await this.gemini.suggestNextTasks(idea);
        return { tasks, engine: 'gemini' };
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Gemini task suggestion failed';
        return { tasks: suggestTasksLocally(idea), engine: 'local-studio', fallbackReason: reason };
      }
    }
    return { tasks: suggestTasksLocally(idea), engine: 'local-studio' };
  }

  public async streamCopilot(params: {
    idea: IdeaDetail;
    persona: CopilotPersona;
    message: string;
    previousInteractionId: string | null;
    onDelta: (chunk: string) => void;
  }): Promise<{
    fullText: string;
    interactionId: string | null;
    tokensUsed: number;
    engine: 'gemini' | 'local-studio';
    fallbackReason?: string;
  }> {
    if (this.shouldUseGemini()) {
      try {
        const res = await this.gemini.streamCopilotReply(params);
        return { ...res, engine: 'gemini' };
      } catch (err) {
        if (this.gemini.getModel() !== DEFAULT_GEMINI_MODEL) {
          try {
            const res = await this.gemini.streamCopilotReply({
              ...params,
              previousInteractionId: null,
              modelOverride: DEFAULT_GEMINI_MODEL,
            });
            return {
              ...res,
              engine: 'gemini',
              fallbackReason: `Auto-switched to ${DEFAULT_GEMINI_MODEL}`,
            };
          } catch {
            // Fall through to local stream
          }
        }
        const reason = err instanceof Error ? err.message : 'Gemini streaming failed';
        const localText = buildLocalCopilotReply(params.idea, params.persona, params.message);
        await streamStringChunks(localText, params.onDelta);
        return {
          fullText: localText,
          interactionId: null,
          tokensUsed: 0,
          engine: 'local-studio',
          fallbackReason: reason,
        };
      }
    }

    const localText = buildLocalCopilotReply(params.idea, params.persona, params.message);
    await streamStringChunks(localText, params.onDelta);
    return {
      fullText: localText,
      interactionId: null,
      tokensUsed: 0,
      engine: 'local-studio',
    };
  }
}

async function streamStringChunks(text: string, onDelta: (chunk: string) => void): Promise<void> {
  const words = text.split(/(\s+)/);
  for (let i = 0; i < words.length; i += 3) {
    const chunk = words.slice(i, i + 3).join('');
    if (chunk) onDelta(chunk);
    await new Promise((r) => setTimeout(r, 12));
  }
}
