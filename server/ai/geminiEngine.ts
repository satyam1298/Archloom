import { GoogleGenAI } from '@google/genai';
import type {
  Blueprint,
  CopilotPersona,
  GenerateIdeaInput,
  IdeaDetail,
  NodeLayer,
  TaskPriority,
  ViabilityScores,
} from '../../shared/types.js';
import type { GeneratedIdeaBundle } from '../db.js';

export const AVAILABLE_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.1-pro-preview',
];

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const IDEA_BUNDLE_JSON_SCHEMA = {
  type: 'object',
  required: ['title', 'tagline', 'category', 'blueprint', 'scores', 'nodes', 'edges', 'tasks'],
  properties: {
    title: { type: 'string' },
    tagline: { type: 'string' },
    category: { type: 'string' },
    blueprint: {
      type: 'object',
      required: [
        'problem',
        'solutionThesis',
        'targetAudience',
        'uniqueAngle',
        'monetization',
        'techStack',
        'mvpScope',
        'phaseTwoScope',
        'risks',
        'pitchHook',
      ],
      properties: {
        problem: { type: 'string' },
        solutionThesis: { type: 'string' },
        targetAudience: { type: 'array', items: { type: 'string' } },
        uniqueAngle: { type: 'string' },
        monetization: { type: 'string' },
        techStack: { type: 'array', items: { type: 'string' } },
        mvpScope: { type: 'array', items: { type: 'string' } },
        phaseTwoScope: { type: 'array', items: { type: 'string' } },
        risks: {
          type: 'array',
          items: {
            type: 'object',
            required: ['risk', 'severity', 'mitigation'],
            properties: {
              risk: { type: 'string' },
              severity: { type: 'string', enum: ['high', 'medium', 'low'] },
              mitigation: { type: 'string' },
            },
          },
        },
        pitchHook: { type: 'string' },
      },
    },
    scores: {
      type: 'object',
      required: ['novelty', 'feasibility', 'marketPull', 'defensibility', 'speedToMvp'],
      properties: {
        novelty: { type: 'number' },
        feasibility: { type: 'number' },
        marketPull: { type: 'number' },
        defensibility: { type: 'number' },
        speedToMvp: { type: 'number' },
      },
    },
    nodes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['key', 'label', 'layer', 'description', 'tech', 'x', 'y'],
        properties: {
          key: { type: 'string' },
          label: { type: 'string' },
          layer: { type: 'string', enum: ['client', 'api', 'ai', 'data', 'infra'] },
          description: { type: 'string' },
          tech: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
        },
      },
    },
    edges: {
      type: 'array',
      items: {
        type: 'object',
        required: ['sourceKey', 'targetKey', 'label'],
        properties: {
          sourceKey: { type: 'string' },
          targetKey: { type: 'string' },
          label: { type: 'string' },
        },
      },
    },
    tasks: {
      type: 'array',
      items: {
        type: 'object',
        required: ['title', 'description', 'phase', 'priority', 'estimatedHours'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          phase: { type: 'string' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
          estimatedHours: { type: 'number' },
        },
      },
    },
  },
};

const REMIX_JSON_SCHEMA = {
  type: 'object',
  required: ['title', 'tagline', 'category', 'blueprint', 'scores'],
  properties: {
    title: { type: 'string' },
    tagline: { type: 'string' },
    category: { type: 'string' },
    blueprint: IDEA_BUNDLE_JSON_SCHEMA.properties.blueprint,
    scores: IDEA_BUNDLE_JSON_SCHEMA.properties.scores,
  },
};

const SUGGEST_NODE_SCHEMA = {
  type: 'object',
  required: ['label', 'layer', 'description', 'tech', 'x', 'y', 'edgeLabel'],
  properties: {
    label: { type: 'string' },
    layer: { type: 'string', enum: ['client', 'api', 'ai', 'data', 'infra'] },
    description: { type: 'string' },
    tech: { type: 'string' },
    x: { type: 'number' },
    y: { type: 'number' },
    connectFromNodeId: { type: 'string' },
    edgeLabel: { type: 'string' },
  },
};

const SUGGEST_TASKS_SCHEMA = {
  type: 'object',
  required: ['tasks'],
  properties: {
    tasks: {
      type: 'array',
      items: {
        type: 'object',
        required: ['title', 'description', 'phase', 'priority', 'estimatedHours'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          phase: { type: 'string' },
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
          estimatedHours: { type: 'number' },
        },
      },
    },
  },
};

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 75;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizeScores(scores: ViabilityScores): ViabilityScores {
  return {
    novelty: clampScore(scores.novelty),
    feasibility: clampScore(scores.feasibility),
    marketPull: clampScore(scores.marketPull),
    defensibility: clampScore(scores.defensibility),
    speedToMvp: clampScore(scores.speedToMvp),
  };
}

function personaInstruction(persona: CopilotPersona): string {
  switch (persona) {
    case 'architect':
      return 'You are a Principal Systems Architect. Be concrete about API boundaries, SQLite/Postgres data models, latency, failure modes, and security. Reference the actual nodes and stack in the project.';
    case 'critic':
      return 'You are a sharp, candid Seed/Series-A Venture Partner playing Devil’s Advocate. Expose hidden distribution risks, weak moats, and scope bloat—then end with one concrete strategic fix.';
    case 'growth':
      return 'You are a Product Growth & Launch Strategist. Focus on positioning hooks, aha-moment onboarding, viral artifact loops, and getting the first 100 passionate users.';
    case 'strategist':
    default:
      return 'You are an experienced AI Product Strategist and Co-Founder. Help sharpen user value, prioritize the tightest MVP, and resolve product trade-offs clearly using Markdown bullets.';
  }
}

export class GeminiEngine {
  private apiKey: string;
  private model: string;

  constructor(
    apiKey = process.env.GEMINI_API_KEY || '',
    model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL
  ) {
    this.apiKey = apiKey.trim();
    this.model = model.trim() || DEFAULT_GEMINI_MODEL;
  }

  private getThinkingLevel(): 'minimal' | 'low' {
    return this.model.includes('flash-lite') ? 'minimal' : 'low';
  }

  public isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  public getMaskedKey(): string | null {
    if (!this.apiKey) return null;
    if (this.apiKey.length <= 8) return '••••••••';
    return `${this.apiKey.slice(0, 4)}••••${this.apiKey.slice(-4)}`;
  }

  public getModel(): string {
    return this.model;
  }

  public updateConfig(opts: { apiKey?: string; model?: string }): void {
    if (opts.apiKey !== undefined) {
      this.apiKey = opts.apiKey.trim();
    }
    if (opts.model !== undefined && opts.model.trim()) {
      this.model = opts.model.trim();
    }
  }

  private getClient(): GoogleGenAI {
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY is not configured');
    }
    return new GoogleGenAI({ apiKey: this.apiKey, httpOptions: { timeout: 25_000 } });
  }

  public async testConnection(modelOverride?: string): Promise<{ ok: boolean; reply: string; model: string }> {
    const client = this.getClient();
    const targetModel = modelOverride || this.model;
    const thinkingLevel = targetModel.includes('flash-lite') ? 'minimal' : 'low';
    const interaction = await client.interactions.create({
      model: targetModel,
      input: 'Reply with exactly: IDEAFORGE_GEMINI_READY',
      generation_config: { thinking_level: thinkingLevel },
      store: false,
    });
    return {
      ok: true,
      reply: interaction.output_text || 'Connected',
      model: targetModel,
    };
  }

  public async generateIdeaBundle(
    input: GenerateIdeaInput,
    modelOverride?: string
  ): Promise<GeneratedIdeaBundle> {
    const client = this.getClient();
    const targetModel = modelOverride || this.model;
    const thinkingLevel = targetModel.includes('flash-lite') ? 'minimal' : 'low';
    const prompt = [
      `Transform this creative software/startup spark into a complete, deeply practical full-stack product blueprint, system architecture graph, and 4-week execution roadmap.`,
      `User Idea Spark: "${input.prompt}"`,
      `Team Mode: ${input.teamMode}`,
      input.constraints ? `Additional Constraints: ${input.constraints}` : '',
      `Position 5 to 7 architecture nodes across canvas coordinates x in [60..720] and y in [70..360] with clean spacing so edges do not overlap.`,
      `Create 6 to 8 high-signal roadmap tasks across phases "Week 1: Foundation", "Week 2: Core AI", "Week 3: UX & Polish", "Week 4: Launch".`,
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await client.interactions.create({
      model: targetModel,
      system_instruction:
        'You are an elite AI Venture Architect & Staff Full-Stack Engineer. Output crisp, non-generic, technically grounded JSON matching the schema.',
      input: prompt,
      generation_config: { thinking_level: thinkingLevel },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: IDEA_BUNDLE_JSON_SCHEMA,
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text || '{}') as {
      title: string;
      tagline: string;
      category: string;
      blueprint: Blueprint;
      scores: ViabilityScores;
      nodes: Array<{
        key: string;
        label: string;
        layer: NodeLayer;
        description: string;
        tech: string;
        x: number;
        y: number;
      }>;
      edges: Array<{ sourceKey: string; targetKey: string; label: string }>;
      tasks: Array<{
        title: string;
        description: string;
        phase: string;
        priority: TaskPriority;
        estimatedHours: number;
      }>;
    };

    return {
      title: parsed.title,
      tagline: parsed.tagline,
      rawPrompt: input.prompt.trim(),
      category: parsed.category,
      stage: 'blueprint',
      aiMode: 'gemini',
      blueprint: parsed.blueprint,
      scores: normalizeScores(parsed.scores),
      nodes: parsed.nodes.map((n, idx) => ({
        ...n,
        x: Math.max(40, Math.min(760, Number(n.x) || 80 + idx * 120)),
        y: Math.max(40, Math.min(380, Number(n.y) || 120 + (idx % 2) * 150)),
      })),
      edges: parsed.edges,
      tasks: parsed.tasks.map((t) => ({
        ...t,
        status: 'backlog' as const,
        estimatedHours: Math.max(1, Math.min(80, Math.round(Number(t.estimatedHours) || 4))),
      })),
    };
  }

  public async remixIdea(
    existing: IdeaDetail,
    lens: string
  ): Promise<{
    title: string;
    tagline: string;
    category: string;
    aiMode: 'gemini';
    blueprint: Blueprint;
    scores: ViabilityScores;
  }> {
    const client = this.getClient();
    const interaction = await client.interactions.create({
      model: this.model,
      system_instruction:
        'You are a creative product pivot strategist. Remix the provided project blueprint through the requested strategic lens while preserving technical realism.',
      input: JSON.stringify({
        currentTitle: existing.title,
        currentTagline: existing.tagline,
        currentBlueprint: existing.blueprint,
        currentScores: existing.scores,
        pivotLens: lens,
      }),
      generation_config: { thinking_level: this.getThinkingLevel() },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: REMIX_JSON_SCHEMA,
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text || '{}') as {
      title: string;
      tagline: string;
      category: string;
      blueprint: Blueprint;
      scores: ViabilityScores;
    };

    return {
      title: parsed.title,
      tagline: parsed.tagline,
      category: parsed.category,
      aiMode: 'gemini',
      blueprint: parsed.blueprint,
      scores: normalizeScores(parsed.scores),
    };
  }

  public async suggestArchitectureNode(idea: IdeaDetail): Promise<{
    label: string;
    layer: NodeLayer;
    description: string;
    tech: string;
    x: number;
    y: number;
    connectFromNodeId?: string;
    edgeLabel: string;
  }> {
    const client = this.getClient();
    const interaction = await client.interactions.create({
      model: this.model,
      system_instruction:
        'You are a Staff Systems Architect. Propose ONE missing high-impact architecture component that complements the existing nodes, placing it at non-overlapping x (50..740) and y (50..360) coordinates and connecting it to an existing node ID.',
      input: JSON.stringify({
        project: idea.title,
        blueprintSummary: idea.blueprint.solutionThesis,
        existingNodes: idea.nodes.map((n) => ({ id: n.id, label: n.label, layer: n.layer, x: n.x, y: n.y })),
      }),
      generation_config: { thinking_level: this.getThinkingLevel() },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SUGGEST_NODE_SCHEMA,
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text || '{}') as {
      label: string;
      layer: NodeLayer;
      description: string;
      tech: string;
      x: number;
      y: number;
      connectFromNodeId?: string;
      edgeLabel: string;
    };

    const validAnchor = idea.nodes.some((n) => n.id === parsed.connectFromNodeId)
      ? parsed.connectFromNodeId
      : idea.nodes[0]?.id;

    return {
      label: parsed.label,
      layer: parsed.layer,
      description: parsed.description,
      tech: parsed.tech,
      x: Math.max(40, Math.min(760, Number(parsed.x) || 400)),
      y: Math.max(40, Math.min(380, Number(parsed.y) || 220)),
      connectFromNodeId: validAnchor,
      edgeLabel: parsed.edgeLabel || 'integrates',
    };
  }

  public async suggestNextTasks(idea: IdeaDetail): Promise<
    Array<{
      title: string;
      description: string;
      phase: string;
      priority: TaskPriority;
      estimatedHours: number;
    }>
  > {
    const client = this.getClient();
    const interaction = await client.interactions.create({
      model: this.model,
      system_instruction:
        'You are a Technical Product Lead. Suggest exactly 3 crisp, non-duplicate engineering or launch tasks tailored to the current roadmap and MVP scope.',
      input: JSON.stringify({
        title: idea.title,
        mvpScope: idea.blueprint.mvpScope,
        existingTasks: idea.tasks.map((t) => ({ title: t.title, status: t.status, phase: t.phase })),
      }),
      generation_config: { thinking_level: this.getThinkingLevel() },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SUGGEST_TASKS_SCHEMA,
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text || '{"tasks":[]}') as {
      tasks: Array<{
        title: string;
        description: string;
        phase: string;
        priority: TaskPriority;
        estimatedHours: number;
      }>;
    };

    return (parsed.tasks || []).slice(0, 3).map((t) => ({
      ...t,
      estimatedHours: Math.max(1, Math.min(80, Math.round(Number(t.estimatedHours) || 4))),
    }));
  }

  public async streamCopilotReply(params: {
    idea: IdeaDetail;
    persona: CopilotPersona;
    message: string;
    previousInteractionId: string | null;
    onDelta: (chunk: string) => void;
    modelOverride?: string;
  }): Promise<{ fullText: string; interactionId: string | null; tokensUsed: number }> {
    const client = this.getClient();
    const targetModel = params.modelOverride || this.model;
    const thinkingLevel = targetModel.includes('flash-lite') ? 'minimal' : 'low';
    const contextHeader = params.previousInteractionId
      ? ''
      : `Project Context:\nTitle: ${params.idea.title}\nTagline: ${params.idea.tagline}\nProblem: ${params.idea.blueprint.problem}\nSolution: ${params.idea.blueprint.solutionThesis}\nTech Stack: ${params.idea.blueprint.techStack.join(', ')}\nMVP Scope: ${params.idea.blueprint.mvpScope.join(' | ')}\nArchitecture Nodes: ${params.idea.nodes.map((n) => `${n.label} [${n.layer}]`).join(', ')}\n\n`;

    const stream = await client.interactions.create({
      model: targetModel,
      system_instruction: personaInstruction(params.persona),
      input: `${contextHeader}User Question: ${params.message}`,
      ...(params.previousInteractionId ? { previous_interaction_id: params.previousInteractionId } : {}),
      generation_config: { thinking_level: thinkingLevel },
      stream: true,
      store: true,
    });

    let fullText = '';
    let interactionId: string | null = null;
    let tokensUsed = 0;

    for await (const event of stream) {
      if (event.event_type === 'interaction.created') {
        interactionId = event.interaction.id;
      } else if (event.event_type === 'step.delta') {
        if (event.delta.type === 'text' && event.delta.text) {
          fullText += event.delta.text;
          params.onDelta(event.delta.text);
        }
      } else if (event.event_type === 'interaction.completed') {
        interactionId = event.interaction.id;
        tokensUsed = event.interaction.usage?.total_tokens ?? 0;
      }
    }

    return { fullText, interactionId, tokensUsed };
  }
}
