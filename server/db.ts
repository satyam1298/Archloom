import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  ArchitectureEdge,
  ArchitectureNode,
  Blueprint,
  CopilotMessage,
  CopilotPersona,
  IdeaDetail,
  IdeaSnapshot,
  IdeaStage,
  IdeaSummary,
  NodeLayer,
  RoadmapTask,
  TaskPriority,
  TaskStatus,
  ViabilityScores,
} from '../shared/types.js';
import { STARTER_PROJECTS, type SeedProjectPayload } from './seed.js';

export interface GeneratedIdeaBundle {
  title: string;
  tagline: string;
  rawPrompt: string;
  category: string;
  stage: IdeaStage;
  aiMode: 'gemini' | 'local-studio';
  blueprint: Blueprint;
  scores: ViabilityScores;
  nodes: Array<{
    key?: string;
    label: string;
    layer: NodeLayer;
    description: string;
    tech: string;
    x: number;
    y: number;
  }>;
  edges: Array<{
    sourceKey: string;
    targetKey: string;
    label: string;
  }>;
  tasks: Array<{
    title: string;
    description: string;
    phase: string;
    status: TaskStatus;
    priority: TaskPriority;
    estimatedHours: number;
  }>;
}

export class IdeaDatabase {
  public readonly db: DatabaseSync;

  constructor(dbPath = process.env.DB_PATH || './data/ideaforge.db') {
    if (dbPath !== ':memory:') {
      const resolvedDir = path.dirname(path.resolve(dbPath));
      fs.mkdirSync(resolvedDir, { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS ideas (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        tagline TEXT NOT NULL,
        raw_prompt TEXT NOT NULL,
        category TEXT NOT NULL,
        stage TEXT NOT NULL DEFAULT 'blueprint',
        ai_mode TEXT NOT NULL DEFAULT 'local-studio',
        blueprint_json TEXT NOT NULL,
        scores_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS architecture_nodes (
        id TEXT PRIMARY KEY,
        idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        layer TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        tech TEXT NOT NULL DEFAULT '',
        x REAL NOT NULL,
        y REAL NOT NULL
      );

      CREATE TABLE IF NOT EXISTS architecture_edges (
        id TEXT PRIMARY KEY,
        idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
        source_id TEXT NOT NULL REFERENCES architecture_nodes(id) ON DELETE CASCADE,
        target_id TEXT NOT NULL REFERENCES architecture_nodes(id) ON DELETE CASCADE,
        label TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS roadmap_tasks (
        id TEXT PRIMARY KEY,
        idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        phase TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'backlog',
        priority TEXT NOT NULL DEFAULT 'medium',
        estimated_hours INTEGER NOT NULL DEFAULT 4,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS copilot_messages (
        id TEXT PRIMARY KEY,
        idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
        persona TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        interaction_id TEXT,
        tokens_used INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS idea_snapshots (
        id TEXT PRIMARY KEY,
        idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
        version_label TEXT NOT NULL,
        summary TEXT NOT NULL,
        snapshot_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  public seedIfEmpty(): void {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM ideas').get() as { count: number };
    if (row.count > 0) return;

    for (const project of STARTER_PROJECTS) {
      this.createIdeaBundle({
        ...project,
        aiMode: 'local-studio',
      });
    }
  }

  public listIdeas(search?: string, stage?: string): IdeaSummary[] {
    let query = `
      SELECT
        i.id,
        i.title,
        i.tagline,
        i.category,
        i.stage,
        i.ai_mode,
        i.scores_json,
        i.created_at,
        i.updated_at,
        (SELECT COUNT(*) FROM roadmap_tasks t WHERE t.idea_id = i.id) as task_count,
        (SELECT COUNT(*) FROM roadmap_tasks t WHERE t.idea_id = i.id AND t.status = 'done') as done_task_count
      FROM ideas i
    `;
    const conditions: string[] = [];
    const params: string[] = [];

    if (search && search.trim().length > 0) {
      conditions.push('(LOWER(i.title) LIKE ? OR LOWER(i.tagline) LIKE ? OR LOWER(i.category) LIKE ?)');
      const term = `%${search.trim().toLowerCase()}%`;
      params.push(term, term, term);
    }

    if (stage && stage !== 'all') {
      conditions.push('i.stage = ?');
      params.push(stage);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY i.updated_at DESC';

    const rows = this.db.prepare(query).all(...params) as Array<{
      id: string;
      title: string;
      tagline: string;
      category: string;
      stage: IdeaStage;
      ai_mode: 'gemini' | 'local-studio';
      scores_json: string;
      created_at: string;
      updated_at: string;
      task_count: number;
      done_task_count: number;
    }>;

    return rows.map((r) => {
      const scores = JSON.parse(r.scores_json) as ViabilityScores;
      const overallScore = Math.round(
        (scores.novelty +
          scores.feasibility +
          scores.marketPull +
          scores.defensibility +
          scores.speedToMvp) /
          5
      );
      return {
        id: r.id,
        title: r.title,
        tagline: r.tagline,
        category: r.category,
        stage: r.stage,
        aiMode: r.ai_mode,
        overallScore,
        taskCount: r.task_count,
        doneTaskCount: r.done_task_count,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    });
  }

  public getIdea(id: string): IdeaDetail | null {
    const row = this.db.prepare('SELECT * FROM ideas WHERE id = ?').get(id) as
      | {
          id: string;
          title: string;
          tagline: string;
          raw_prompt: string;
          category: string;
          stage: IdeaStage;
          ai_mode: 'gemini' | 'local-studio';
          blueprint_json: string;
          scores_json: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (!row) return null;

    const nodes = (
      this.db
        .prepare('SELECT id, idea_id, label, layer, description, tech, x, y FROM architecture_nodes WHERE idea_id = ?')
        .all(id) as Array<{
        id: string;
        idea_id: string;
        label: string;
        layer: NodeLayer;
        description: string;
        tech: string;
        x: number;
        y: number;
      }>
    ).map((n) => ({
      id: n.id,
      ideaId: n.idea_id,
      label: n.label,
      layer: n.layer,
      description: n.description,
      tech: n.tech,
      x: n.x,
      y: n.y,
    }));

    const edges = (
      this.db
        .prepare('SELECT id, idea_id, source_id, target_id, label FROM architecture_edges WHERE idea_id = ?')
        .all(id) as Array<{
        id: string;
        idea_id: string;
        source_id: string;
        target_id: string;
        label: string;
      }>
    ).map((e) => ({
      id: e.id,
      ideaId: e.idea_id,
      sourceId: e.source_id,
      targetId: e.target_id,
      label: e.label,
    }));

    const tasks = (
      this.db
        .prepare(
          'SELECT id, idea_id, title, description, phase, status, priority, estimated_hours, position, created_at FROM roadmap_tasks WHERE idea_id = ? ORDER BY position ASC, created_at ASC'
        )
        .all(id) as Array<{
        id: string;
        idea_id: string;
        title: string;
        description: string;
        phase: string;
        status: TaskStatus;
        priority: TaskPriority;
        estimated_hours: number;
        position: number;
        created_at: string;
      }>
    ).map((t) => ({
      id: t.id,
      ideaId: t.idea_id,
      title: t.title,
      description: t.description,
      phase: t.phase,
      status: t.status,
      priority: t.priority,
      estimatedHours: t.estimated_hours,
      position: t.position,
      createdAt: t.created_at,
    }));

    const messages = (
      this.db
        .prepare(
          'SELECT id, idea_id, persona, role, content, interaction_id, tokens_used, created_at FROM copilot_messages WHERE idea_id = ? ORDER BY created_at ASC'
        )
        .all(id) as Array<{
        id: string;
        idea_id: string;
        persona: CopilotPersona;
        role: 'user' | 'assistant';
        content: string;
        interaction_id: string | null;
        tokens_used: number;
        created_at: string;
      }>
    ).map((m) => ({
      id: m.id,
      ideaId: m.idea_id,
      persona: m.persona,
      role: m.role,
      content: m.content,
      interactionId: m.interaction_id,
      tokensUsed: m.tokens_used,
      createdAt: m.created_at,
    }));

    const snapshots = (
      this.db
        .prepare(
          'SELECT id, idea_id, version_label, summary, created_at FROM idea_snapshots WHERE idea_id = ? ORDER BY created_at DESC'
        )
        .all(id) as Array<{
        id: string;
        idea_id: string;
        version_label: string;
        summary: string;
        created_at: string;
      }>
    ).map((s) => ({
      id: s.id,
      ideaId: s.idea_id,
      versionLabel: s.version_label,
      summary: s.summary,
      createdAt: s.created_at,
    }));

    return {
      id: row.id,
      title: row.title,
      tagline: row.tagline,
      rawPrompt: row.raw_prompt,
      category: row.category,
      stage: row.stage,
      aiMode: row.ai_mode,
      blueprint: JSON.parse(row.blueprint_json) as Blueprint,
      scores: JSON.parse(row.scores_json) as ViabilityScores,
      nodes,
      edges,
      tasks,
      messages,
      snapshots,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  public createIdeaBundle(bundle: GeneratedIdeaBundle): IdeaDetail {
    const ideaId = crypto.randomUUID();
    const now = new Date().toISOString();

    this.db.exec('BEGIN');
    try {
      this.db
        .prepare(
          `INSERT INTO ideas (id, title, tagline, raw_prompt, category, stage, ai_mode, blueprint_json, scores_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          ideaId,
          bundle.title,
          bundle.tagline,
          bundle.rawPrompt,
          bundle.category,
          bundle.stage,
          bundle.aiMode,
          JSON.stringify(bundle.blueprint),
          JSON.stringify(bundle.scores),
          now,
          now
        );

      const keyToId = new Map<string, string>();
      const insertNode = this.db.prepare(
        `INSERT INTO architecture_nodes (id, idea_id, label, layer, description, tech, x, y)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );

      bundle.nodes.forEach((node, idx) => {
        const nodeId = crypto.randomUUID();
        const key = node.key || `node_${idx}`;
        keyToId.set(key, nodeId);
        keyToId.set(node.label, nodeId);
        insertNode.run(
          nodeId,
          ideaId,
          node.label,
          node.layer,
          node.description,
          node.tech,
          node.x,
          node.y
        );
      });

      const insertEdge = this.db.prepare(
        `INSERT INTO architecture_edges (id, idea_id, source_id, target_id, label)
         VALUES (?, ?, ?, ?, ?)`
      );

      for (const edge of bundle.edges) {
        const sourceId = keyToId.get(edge.sourceKey);
        const targetId = keyToId.get(edge.targetKey);
        if (sourceId && targetId && sourceId !== targetId) {
          insertEdge.run(crypto.randomUUID(), ideaId, sourceId, targetId, edge.label);
        }
      }

      const insertTask = this.db.prepare(
        `INSERT INTO roadmap_tasks (id, idea_id, title, description, phase, status, priority, estimated_hours, position, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      bundle.tasks.forEach((task, index) => {
        insertTask.run(
          crypto.randomUUID(),
          ideaId,
          task.title,
          task.description,
          task.phase,
          task.status,
          task.priority,
          task.estimatedHours,
          index,
          now
        );
      });

      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    this.createSnapshot(ideaId, 'v1.0', `Initial ${bundle.aiMode === 'gemini' ? 'Gemini AI' : 'Studio'} blueprint generated`);
    return this.getIdea(ideaId)!;
  }

  public updateIdeaMeta(
    id: string,
    patch: { title?: string; tagline?: string; stage?: IdeaStage; category?: string }
  ): IdeaDetail | null {
    const existing = this.getIdea(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE ideas SET title = ?, tagline = ?, stage = ?, category = ?, updated_at = ? WHERE id = ?`
      )
      .run(
        patch.title ?? existing.title,
        patch.tagline ?? existing.tagline,
        patch.stage ?? existing.stage,
        patch.category ?? existing.category,
        now,
        id
      );

    return this.getIdea(id);
  }

  public applyRemix(
    id: string,
    update: {
      title: string;
      tagline: string;
      category: string;
      aiMode: 'gemini' | 'local-studio';
      blueprint: Blueprint;
      scores: ViabilityScores;
      lens: string;
    }
  ): IdeaDetail | null {
    const existing = this.getIdea(id);
    if (!existing) return null;

    const versionNum = existing.snapshots.length + 1;
    this.createSnapshot(id, `v${versionNum}.0 (Pre-Remix)`, `Saved before pivot: "${update.lens}"`);

    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE ideas SET title = ?, tagline = ?, category = ?, ai_mode = ?, blueprint_json = ?, scores_json = ?, updated_at = ? WHERE id = ?`
      )
      .run(
        update.title,
        update.tagline,
        update.category,
        update.aiMode,
        JSON.stringify(update.blueprint),
        JSON.stringify(update.scores),
        now,
        id
      );

    return this.getIdea(id);
  }

  public deleteIdea(id: string): boolean {
    const res = this.db.prepare('DELETE FROM ideas WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  private touchIdea(ideaId: string): void {
    this.db.prepare('UPDATE ideas SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), ideaId);
  }

  public addNode(
    ideaId: string,
    input: {
      label: string;
      layer: NodeLayer;
      description: string;
      tech: string;
      x: number;
      y: number;
      connectFromNodeId?: string;
      edgeLabel?: string;
    }
  ): ArchitectureNode {
    const id = crypto.randomUUID();
    this.db
      .prepare(
        `INSERT INTO architecture_nodes (id, idea_id, label, layer, description, tech, x, y)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, ideaId, input.label, input.layer, input.description, input.tech, input.x, input.y);

    if (input.connectFromNodeId) {
      const sourceExists = this.db
        .prepare('SELECT id FROM architecture_nodes WHERE id = ? AND idea_id = ?')
        .get(input.connectFromNodeId, ideaId);
      if (sourceExists) {
        this.db
          .prepare(
            `INSERT INTO architecture_edges (id, idea_id, source_id, target_id, label) VALUES (?, ?, ?, ?, ?)`
          )
          .run(crypto.randomUUID(), ideaId, input.connectFromNodeId, id, input.edgeLabel || 'connects');
      }
    }

    this.touchIdea(ideaId);
    return {
      id,
      ideaId,
      label: input.label,
      layer: input.layer,
      description: input.description,
      tech: input.tech,
      x: input.x,
      y: input.y,
    };
  }

  public updateNode(
    ideaId: string,
    nodeId: string,
    patch: Partial<{ label: string; layer: NodeLayer; description: string; tech: string; x: number; y: number }>
  ): ArchitectureNode | null {
    const existing = this.db
      .prepare('SELECT * FROM architecture_nodes WHERE id = ? AND idea_id = ?')
      .get(nodeId, ideaId) as
      | {
          id: string;
          idea_id: string;
          label: string;
          layer: NodeLayer;
          description: string;
          tech: string;
          x: number;
          y: number;
        }
      | undefined;

    if (!existing) return null;

    const updated: ArchitectureNode = {
      id: existing.id,
      ideaId: existing.idea_id,
      label: patch.label ?? existing.label,
      layer: patch.layer ?? existing.layer,
      description: patch.description ?? existing.description,
      tech: patch.tech ?? existing.tech,
      x: patch.x ?? existing.x,
      y: patch.y ?? existing.y,
    };

    this.db
      .prepare(
        `UPDATE architecture_nodes SET label = ?, layer = ?, description = ?, tech = ?, x = ?, y = ? WHERE id = ? AND idea_id = ?`
      )
      .run(
        updated.label,
        updated.layer,
        updated.description,
        updated.tech,
        updated.x,
        updated.y,
        nodeId,
        ideaId
      );

    this.touchIdea(ideaId);
    return updated;
  }

  public deleteNode(ideaId: string, nodeId: string): boolean {
    const res = this.db
      .prepare('DELETE FROM architecture_nodes WHERE id = ? AND idea_id = ?')
      .run(nodeId, ideaId);
    if (Number(res.changes) > 0) {
      this.touchIdea(ideaId);
      return true;
    }
    return false;
  }

  public addEdge(ideaId: string, sourceId: string, targetId: string, label: string): ArchitectureEdge | null {
    if (sourceId === targetId) return null;
    const validSource = this.db
      .prepare('SELECT id FROM architecture_nodes WHERE id = ? AND idea_id = ?')
      .get(sourceId, ideaId);
    const validTarget = this.db
      .prepare('SELECT id FROM architecture_nodes WHERE id = ? AND idea_id = ?')
      .get(targetId, ideaId);
    if (!validSource || !validTarget) return null;

    const id = crypto.randomUUID();
    this.db
      .prepare(`INSERT INTO architecture_edges (id, idea_id, source_id, target_id, label) VALUES (?, ?, ?, ?, ?)`)
      .run(id, ideaId, sourceId, targetId, label);
    this.touchIdea(ideaId);
    return { id, ideaId, sourceId, targetId, label };
  }

  public deleteEdge(ideaId: string, edgeId: string): boolean {
    const res = this.db.prepare('DELETE FROM architecture_edges WHERE id = ? AND idea_id = ?').run(edgeId, ideaId);
    if (Number(res.changes) > 0) {
      this.touchIdea(ideaId);
      return true;
    }
    return false;
  }

  public addTask(
    ideaId: string,
    input: {
      title: string;
      description: string;
      phase: string;
      status: TaskStatus;
      priority: TaskPriority;
      estimatedHours: number;
    }
  ): RoadmapTask {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const maxPos = this.db
      .prepare('SELECT COALESCE(MAX(position), -1) as max_pos FROM roadmap_tasks WHERE idea_id = ?')
      .get(ideaId) as { max_pos: number };
    const position = maxPos.max_pos + 1;

    this.db
      .prepare(
        `INSERT INTO roadmap_tasks (id, idea_id, title, description, phase, status, priority, estimated_hours, position, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        ideaId,
        input.title,
        input.description,
        input.phase,
        input.status,
        input.priority,
        input.estimatedHours,
        position,
        now
      );

    this.touchIdea(ideaId);
    return {
      id,
      ideaId,
      title: input.title,
      description: input.description,
      phase: input.phase,
      status: input.status,
      priority: input.priority,
      estimatedHours: input.estimatedHours,
      position,
      createdAt: now,
    };
  }

  public updateTask(
    ideaId: string,
    taskId: string,
    patch: Partial<{
      title: string;
      description: string;
      phase: string;
      status: TaskStatus;
      priority: TaskPriority;
      estimatedHours: number;
      position: number;
    }>
  ): RoadmapTask | null {
    const existing = this.db
      .prepare('SELECT * FROM roadmap_tasks WHERE id = ? AND idea_id = ?')
      .get(taskId, ideaId) as
      | {
          id: string;
          idea_id: string;
          title: string;
          description: string;
          phase: string;
          status: TaskStatus;
          priority: TaskPriority;
          estimated_hours: number;
          position: number;
          created_at: string;
        }
      | undefined;

    if (!existing) return null;

    const updated: RoadmapTask = {
      id: existing.id,
      ideaId: existing.idea_id,
      title: patch.title ?? existing.title,
      description: patch.description ?? existing.description,
      phase: patch.phase ?? existing.phase,
      status: patch.status ?? existing.status,
      priority: patch.priority ?? existing.priority,
      estimatedHours: patch.estimatedHours ?? existing.estimated_hours,
      position: patch.position ?? existing.position,
      createdAt: existing.created_at,
    };

    this.db
      .prepare(
        `UPDATE roadmap_tasks SET title = ?, description = ?, phase = ?, status = ?, priority = ?, estimated_hours = ?, position = ? WHERE id = ? AND idea_id = ?`
      )
      .run(
        updated.title,
        updated.description,
        updated.phase,
        updated.status,
        updated.priority,
        updated.estimatedHours,
        updated.position,
        taskId,
        ideaId
      );

    this.touchIdea(ideaId);
    return updated;
  }

  public deleteTask(ideaId: string, taskId: string): boolean {
    const res = this.db.prepare('DELETE FROM roadmap_tasks WHERE id = ? AND idea_id = ?').run(taskId, ideaId);
    if (Number(res.changes) > 0) {
      this.touchIdea(ideaId);
      return true;
    }
    return false;
  }

  public addCopilotMessage(input: {
    ideaId: string;
    persona: CopilotPersona;
    role: 'user' | 'assistant';
    content: string;
    interactionId?: string | null;
    tokensUsed?: number;
  }): CopilotMessage {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO copilot_messages (id, idea_id, persona, role, content, interaction_id, tokens_used, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.ideaId,
        input.persona,
        input.role,
        input.content,
        input.interactionId ?? null,
        input.tokensUsed ?? 0,
        now
      );

    return {
      id,
      ideaId: input.ideaId,
      persona: input.persona,
      role: input.role,
      content: input.content,
      interactionId: input.interactionId ?? null,
      tokensUsed: input.tokensUsed ?? 0,
      createdAt: now,
    };
  }

  public getLastInteractionId(ideaId: string, persona: CopilotPersona): string | null {
    const row = this.db
      .prepare(
        `SELECT interaction_id FROM copilot_messages
         WHERE idea_id = ? AND persona = ? AND role = 'assistant' AND interaction_id IS NOT NULL
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(ideaId, persona) as { interaction_id: string } | undefined;

    return row?.interaction_id ?? null;
  }

  public clearCopilotMessages(ideaId: string): void {
    this.db.prepare('DELETE FROM copilot_messages WHERE idea_id = ?').run(ideaId);
  }

  public createSnapshot(ideaId: string, versionLabel: string, summary: string): IdeaSnapshot | null {
    const full = this.getIdea(ideaId);
    if (!full) return null;

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const snapshotPayload = {
      title: full.title,
      tagline: full.tagline,
      category: full.category,
      stage: full.stage,
      blueprint: full.blueprint,
      scores: full.scores,
      nodes: full.nodes,
      edges: full.edges,
    };

    this.db
      .prepare(
        `INSERT INTO idea_snapshots (id, idea_id, version_label, summary, snapshot_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, ideaId, versionLabel, summary, JSON.stringify(snapshotPayload), now);

    return {
      id,
      ideaId,
      versionLabel,
      summary,
      createdAt: now,
    };
  }

  public restoreSnapshot(ideaId: string, snapshotId: string): IdeaDetail | null {
    const row = this.db
      .prepare('SELECT * FROM idea_snapshots WHERE id = ? AND idea_id = ?')
      .get(snapshotId, ideaId) as
      | {
          id: string;
          version_label: string;
          snapshot_json: string;
        }
      | undefined;

    if (!row) return null;

    const parsed = JSON.parse(row.snapshot_json) as {
      title: string;
      tagline: string;
      category: string;
      stage: IdeaStage;
      blueprint: Blueprint;
      scores: ViabilityScores;
      nodes: ArchitectureNode[];
      edges: ArchitectureEdge[];
    };

    const now = new Date().toISOString();
    this.db.exec('BEGIN');
    try {
      this.db
        .prepare(
          `UPDATE ideas SET title = ?, tagline = ?, category = ?, stage = ?, blueprint_json = ?, scores_json = ?, updated_at = ? WHERE id = ?`
        )
        .run(
          parsed.title,
          parsed.tagline,
          parsed.category,
          parsed.stage,
          JSON.stringify(parsed.blueprint),
          JSON.stringify(parsed.scores),
          now,
          ideaId
        );

      this.db.prepare('DELETE FROM architecture_edges WHERE idea_id = ?').run(ideaId);
      this.db.prepare('DELETE FROM architecture_nodes WHERE idea_id = ?').run(ideaId);

      const idMap = new Map<string, string>();
      const insertNode = this.db.prepare(
        `INSERT INTO architecture_nodes (id, idea_id, label, layer, description, tech, x, y)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const n of parsed.nodes) {
        const newId = crypto.randomUUID();
        idMap.set(n.id, newId);
        insertNode.run(newId, ideaId, n.label, n.layer, n.description, n.tech, n.x, n.y);
      }

      const insertEdge = this.db.prepare(
        `INSERT INTO architecture_edges (id, idea_id, source_id, target_id, label) VALUES (?, ?, ?, ?, ?)`
      );
      for (const e of parsed.edges) {
        const s = idMap.get(e.sourceId);
        const t = idMap.get(e.targetId);
        if (s && t) {
          insertEdge.run(crypto.randomUUID(), ideaId, s, t, e.label);
        }
      }

      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    return this.getIdea(ideaId);
  }
}
