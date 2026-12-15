import { z } from 'zod';

export const IdeaStageSchema = z.enum(['spark', 'blueprint', 'building', 'launched']);
export type IdeaStage = z.infer<typeof IdeaStageSchema>;

export const NodeLayerSchema = z.enum(['client', 'api', 'ai', 'data', 'infra']);
export type NodeLayer = z.infer<typeof NodeLayerSchema>;

export const TaskStatusSchema = z.enum(['backlog', 'in_progress', 'review', 'done']);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const TaskPrioritySchema = z.enum(['high', 'medium', 'low']);
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

export const CopilotPersonaSchema = z.enum(['strategist', 'architect', 'critic', 'growth']);
export type CopilotPersona = z.infer<typeof CopilotPersonaSchema>;

export const RiskItemSchema = z.object({
  risk: z.string(),
  severity: z.enum(['high', 'medium', 'low']),
  mitigation: z.string(),
});

export const BlueprintSchema = z.object({
  problem: z.string(),
  solutionThesis: z.string(),
  targetAudience: z.array(z.string()),
  uniqueAngle: z.string(),
  monetization: z.string(),
  techStack: z.array(z.string()),
  mvpScope: z.array(z.string()),
  phaseTwoScope: z.array(z.string()),
  risks: z.array(RiskItemSchema),
  pitchHook: z.string(),
});
export type Blueprint = z.infer<typeof BlueprintSchema>;

export const ViabilityScoresSchema = z.object({
  novelty: z.number().min(0).max(100),
  feasibility: z.number().min(0).max(100),
  marketPull: z.number().min(0).max(100),
  defensibility: z.number().min(0).max(100),
  speedToMvp: z.number().min(0).max(100),
});
export type ViabilityScores = z.infer<typeof ViabilityScoresSchema>;

export interface ArchitectureNode {
  id: string;
  ideaId: string;
  label: string;
  layer: NodeLayer;
  description: string;
  tech: string;
  x: number;
  y: number;
}

export interface ArchitectureEdge {
  id: string;
  ideaId: string;
  sourceId: string;
  targetId: string;
  label: string;
}

export interface RoadmapTask {
  id: string;
  ideaId: string;
  title: string;
  description: string;
  phase: string;
  status: TaskStatus;
  priority: TaskPriority;
  estimatedHours: number;
  position: number;
  createdAt: string;
}

export interface CopilotMessage {
  id: string;
  ideaId: string;
  persona: CopilotPersona;
  role: 'user' | 'assistant';
  content: string;
  interactionId: string | null;
  tokensUsed: number;
  createdAt: string;
}

export interface IdeaSnapshot {
  id: string;
  ideaId: string;
  versionLabel: string;
  summary: string;
  createdAt: string;
}

export interface IdeaSummary {
  id: string;
  title: string;
  tagline: string;
  category: string;
  stage: IdeaStage;
  aiMode: 'gemini' | 'local-studio';
  overallScore: number;
  taskCount: number;
  doneTaskCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface IdeaDetail {
  id: string;
  title: string;
  tagline: string;
  rawPrompt: string;
  category: string;
  stage: IdeaStage;
  aiMode: 'gemini' | 'local-studio';
  blueprint: Blueprint;
  scores: ViabilityScores;
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  tasks: RoadmapTask[];
  messages: CopilotMessage[];
  snapshots: IdeaSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export interface AiSettingsStatus {
  hasApiKey: boolean;
  maskedKey: string | null;
  activeEngine: 'gemini' | 'local-studio';
  preferredEngine: 'auto' | 'local-studio';
  model: string;
  availableModels: string[];
}

export const GenerateIdeaInputSchema = z.object({
  prompt: z.string().min(5, 'Describe your creative idea in at least 5 characters').max(3000),
  constraints: z.string().max(1000).optional(),
  teamMode: z.enum(['solo', 'small-team', 'enterprise']).optional().default('solo'),
});
export type GenerateIdeaInput = z.infer<typeof GenerateIdeaInputSchema>;

export const RemixIdeaInputSchema = z.object({
  lens: z.string().min(3).max(400),
});
export type RemixIdeaInput = z.infer<typeof RemixIdeaInputSchema>;

export const CreateTaskInputSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().max(1000).optional().default(''),
  phase: z.string().min(2).max(100).optional().default('Week 1: Foundation'),
  status: TaskStatusSchema.optional().default('backlog'),
  priority: TaskPrioritySchema.optional().default('medium'),
  estimatedHours: z.number().int().min(1).max(200).optional().default(4),
});

export const UpdateTaskInputSchema = z.object({
  title: z.string().min(2).max(200).optional(),
  description: z.string().max(1000).optional(),
  phase: z.string().min(2).max(100).optional(),
  status: TaskStatusSchema.optional(),
  priority: TaskPrioritySchema.optional(),
  estimatedHours: z.number().int().min(1).max(200).optional(),
  position: z.number().int().min(0).optional(),
});

export const CreateNodeInputSchema = z.object({
  label: z.string().min(2).max(120),
  layer: NodeLayerSchema,
  description: z.string().max(500).optional().default(''),
  tech: z.string().max(120).optional().default('TypeScript'),
  x: z.number().min(20).max(1600).optional().default(240),
  y: z.number().min(20).max(1000).optional().default(180),
  connectFromNodeId: z.string().optional(),
  edgeLabel: z.string().max(80).optional().default('calls'),
});

export const UpdateNodeInputSchema = z.object({
  label: z.string().min(2).max(120).optional(),
  layer: NodeLayerSchema.optional(),
  description: z.string().max(500).optional(),
  tech: z.string().max(120).optional(),
  x: z.number().min(10).max(2000).optional(),
  y: z.number().min(10).max(1400).optional(),
});

export const CreateEdgeInputSchema = z.object({
  sourceId: z.string().min(1),
  targetId: z.string().min(1),
  label: z.string().min(1).max(80),
});

export const CopilotStreamInputSchema = z.object({
  message: z.string().min(1).max(4000),
  persona: CopilotPersonaSchema.default('strategist'),
});

export const UpdateIdeaMetaSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  tagline: z.string().min(2).max(280).optional(),
  stage: IdeaStageSchema.optional(),
  category: z.string().min(2).max(80).optional(),
});
