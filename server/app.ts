import express, { type Request, type Response } from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import {
  CopilotStreamInputSchema,
  CreateEdgeInputSchema,
  CreateNodeInputSchema,
  CreateTaskInputSchema,
  GenerateIdeaInputSchema,
  RemixIdeaInputSchema,
  UpdateIdeaMetaSchema,
  UpdateNodeInputSchema,
  UpdateTaskInputSchema,
  type IdeaDetail,
} from '../shared/types.js';
import type { IdeaDatabase } from './db.js';
import { AiOrchestrator } from './ai/service.js';

function ideaToMarkdown(idea: IdeaDetail): string {
  const avg = Math.round(
    (idea.scores.novelty +
      idea.scores.feasibility +
      idea.scores.marketPull +
      idea.scores.defensibility +
      idea.scores.speedToMvp) /
      5
  );

  return [
    `# ${idea.title}`,
    `> ${idea.tagline}`,
    '',
    `- **Category:** ${idea.category}`,
    `- **Stage:** ${idea.stage}`,
    `- **Overall Viability Score:** ${avg}/100`,
    `- **Generated via:** ${idea.aiMode === 'gemini' ? 'Google Gemini AI' : 'Local Studio Engine'}`,
    '',
    `## 60-Second Pitch Hook`,
    idea.blueprint.pitchHook,
    '',
    `## Problem`,
    idea.blueprint.problem,
    '',
    `## Solution Thesis`,
    idea.blueprint.solutionThesis,
    '',
    `## Unique Wedge`,
    idea.blueprint.uniqueAngle,
    '',
    `## Target Audience`,
    ...idea.blueprint.targetAudience.map((a) => `- ${a}`),
    '',
    `## Recommended Tech Stack`,
    ...idea.blueprint.techStack.map((t) => `- ${t}`),
    '',
    `## MVP Scope`,
    ...idea.blueprint.mvpScope.map((m) => `- [ ] ${m}`),
    '',
    `## Risks & Mitigations`,
    ...idea.blueprint.risks.map((r) => `- **[${r.severity.toUpperCase()}]** ${r.risk} → _Mitigation:_ ${r.mitigation}`),
    '',
    `## System Architecture (${idea.nodes.length} Components)`,
    ...idea.nodes.map((n) => `- **${n.label}** (${n.layer} · ${n.tech}): ${n.description}`),
    '',
    `## Execution Roadmap (${idea.tasks.length} Tasks)`,
    ...idea.tasks.map((t) => `- [${t.status === 'done' ? 'x' : ' '}] **${t.title}** (${t.phase}, ${t.priority}, ${t.estimatedHours}h)`),
    '',
  ].join('\n');
}

export function createApp(db: IdeaDatabase, ai = new AiOrchestrator()): express.Express {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'IdeaForge Studio API',
      ai: ai.getStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  // --- AI Settings ---
  app.get('/api/settings/ai', (_req: Request, res: Response) => {
    res.json(ai.getStatus());
  });

  app.post('/api/settings/ai', (req: Request, res: Response) => {
    const body = req.body as {
      apiKey?: string;
      model?: string;
      preferredEngine?: 'auto' | 'local-studio';
    };
    const updated = ai.updateSettings(body || {});
    res.json(updated);
  });

  app.post('/api/settings/test-ai', async (_req: Request, res: Response) => {
    try {
      const result = await ai.gemini.testConnection();
      res.json(result);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to connect to Gemini API',
      });
    }
  });

  // --- Ideas CRUD & Generation ---
  app.get('/api/ideas', (req: Request, res: Response) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const stage = typeof req.query.stage === 'string' ? req.query.stage : undefined;
    res.json({ ideas: db.listIdeas(search, stage) });
  });

  app.post('/api/ideas/generate', async (req: Request, res: Response) => {
    const parsed = GenerateIdeaInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid idea prompt' });
      return;
    }

    const { bundle, fallbackReason } = await ai.generateIdea(parsed.data);
    const created = db.createIdeaBundle(bundle);
    res.status(201).json({ idea: created, fallbackReason });
  });

  app.get('/api/ideas/:id', (req: Request, res: Response) => {
    const idea = db.getIdea(String(req.params.id));
    if (!idea) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    res.json({ idea });
  });

  app.patch('/api/ideas/:id', (req: Request, res: Response) => {
    const parsed = UpdateIdeaMetaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload' });
      return;
    }
    const updated = db.updateIdeaMeta(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    res.json({ idea: updated });
  });

  app.delete('/api/ideas/:id', (req: Request, res: Response) => {
    const deleted = db.deleteIdea(String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/ideas/:id/remix', async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const existing = db.getIdea(id);
    if (!existing) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    const parsed = RemixIdeaInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid remix lens' });
      return;
    }

    const { result, fallbackReason } = await ai.remixIdea(existing, parsed.data.lens);
    const updated = db.applyRemix(id, { ...result, lens: parsed.data.lens });
    res.json({ idea: updated, fallbackReason });
  });

  app.get('/api/ideas/:id/export', (req: Request, res: Response) => {
    const idea = db.getIdea(String(req.params.id));
    if (!idea) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    const format = req.query.format === 'json' ? 'json' : 'markdown';
    if (format === 'json') {
      res.json({ idea });
      return;
    }
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.send(ideaToMarkdown(idea));
  });

  // --- Architecture Nodes & Edges ---
  app.post('/api/ideas/:id/architecture/nodes', (req: Request, res: Response) => {
    const id = String(req.params.id);
    if (!db.getIdea(id)) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    const parsed = CreateNodeInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid node payload' });
      return;
    }
    const node = db.addNode(id, parsed.data);
    res.status(201).json({ node, idea: db.getIdea(id) });
  });

  app.post('/api/ideas/:id/architecture/suggest', async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const existing = db.getIdea(id);
    if (!existing) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    const { node: suggested, engine, fallbackReason } = await ai.suggestArchitectureNode(existing);
    const node = db.addNode(id, suggested);
    res.status(201).json({ node, idea: db.getIdea(id), engine, fallbackReason });
  });

  app.patch('/api/ideas/:id/architecture/nodes/:nodeId', (req: Request, res: Response) => {
    const parsed = UpdateNodeInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid node update' });
      return;
    }
    const node = db.updateNode(String(req.params.id), String(req.params.nodeId), parsed.data);
    if (!node) {
      res.status(404).json({ error: 'Node not found' });
      return;
    }
    res.json({ node });
  });

  app.delete('/api/ideas/:id/architecture/nodes/:nodeId', (req: Request, res: Response) => {
    const ok = db.deleteNode(String(req.params.id), String(req.params.nodeId));
    if (!ok) {
      res.status(404).json({ error: 'Node not found' });
      return;
    }
    res.json({ ok: true, idea: db.getIdea(String(req.params.id)) });
  });

  app.post('/api/ideas/:id/architecture/edges', (req: Request, res: Response) => {
    const id = String(req.params.id);
    const parsed = CreateEdgeInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid edge payload' });
      return;
    }
    const edge = db.addEdge(id, parsed.data.sourceId, parsed.data.targetId, parsed.data.label);
    if (!edge) {
      res.status(400).json({ error: 'Could not connect nodes' });
      return;
    }
    res.status(201).json({ edge, idea: db.getIdea(id) });
  });

  app.delete('/api/ideas/:id/architecture/edges/:edgeId', (req: Request, res: Response) => {
    const ok = db.deleteEdge(String(req.params.id), String(req.params.edgeId));
    if (!ok) {
      res.status(404).json({ error: 'Edge not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Roadmap Tasks ---
  app.post('/api/ideas/:id/tasks', (req: Request, res: Response) => {
    const id = String(req.params.id);
    if (!db.getIdea(id)) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    const parsed = CreateTaskInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid task payload' });
      return;
    }
    const task = db.addTask(id, parsed.data);
    res.status(201).json({ task });
  });

  app.post('/api/ideas/:id/tasks/suggest', async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const existing = db.getIdea(id);
    if (!existing) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    const { tasks: suggested, engine, fallbackReason } = await ai.suggestNextTasks(existing);
    const created = suggested.map((t) =>
      db.addTask(id, { ...t, status: 'backlog' })
    );
    res.status(201).json({ tasks: created, engine, fallbackReason });
  });

  app.patch('/api/ideas/:id/tasks/:taskId', (req: Request, res: Response) => {
    const parsed = UpdateTaskInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid task update' });
      return;
    }
    const task = db.updateTask(String(req.params.id), String(req.params.taskId), parsed.data);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json({ task });
  });

  app.delete('/api/ideas/:id/tasks/:taskId', (req: Request, res: Response) => {
    const ok = db.deleteTask(String(req.params.id), String(req.params.taskId));
    if (!ok) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Snapshots ---
  app.post('/api/ideas/:id/snapshots', (req: Request, res: Response) => {
    const id = String(req.params.id);
    const existing = db.getIdea(id);
    if (!existing) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    const body = req.body as { versionLabel?: string; summary?: string };
    const label = body?.versionLabel?.trim() || `v${existing.snapshots.length + 1}.0`;
    const summary = body?.summary?.trim() || 'Manual checkpoint';
    const snapshot = db.createSnapshot(id, label, summary);
    res.status(201).json({ snapshot });
  });

  app.post('/api/ideas/:id/snapshots/:snapshotId/restore', (req: Request, res: Response) => {
    const restored = db.restoreSnapshot(String(req.params.id), String(req.params.snapshotId));
    if (!restored) {
      res.status(404).json({ error: 'Snapshot not found' });
      return;
    }
    res.json({ idea: restored });
  });

  // --- Streaming AI Co-Pilot (SSE) ---
  app.post('/api/ideas/:id/copilot/stream', async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const idea = db.getIdea(id);
    if (!idea) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }

    const parsed = CopilotStreamInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message' });
      return;
    }

    const { message, persona } = parsed.data;
    const userMsg = db.addCopilotMessage({
      ideaId: id,
      persona,
      role: 'user',
      content: message,
    });

    const previousInteractionId = db.getLastInteractionId(id, persona);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendEvent('meta', { userMessage: userMsg });

    try {
      const result = await ai.streamCopilot({
        idea,
        persona,
        message,
        previousInteractionId,
        onDelta: (chunk) => {
          sendEvent('delta', { text: chunk });
        },
      });

      const assistantMsg = db.addCopilotMessage({
        ideaId: id,
        persona,
        role: 'assistant',
        content: result.fullText,
        interactionId: result.interactionId,
        tokensUsed: result.tokensUsed,
      });

      sendEvent('done', {
        assistantMessage: assistantMsg,
        engine: result.engine,
        fallbackReason: result.fallbackReason,
      });
    } catch (err) {
      sendEvent('error', {
        error: err instanceof Error ? err.message : 'Streaming failed',
      });
    } finally {
      res.end();
    }
  });

  app.delete('/api/ideas/:id/copilot', (req: Request, res: Response) => {
    db.clearCopilotMessages(String(req.params.id));
    res.json({ ok: true });
  });

  // Serve built frontend in production if dist/ exists
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}
