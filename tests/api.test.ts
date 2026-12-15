import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { IdeaDatabase } from '../server/db.js';
import { AiOrchestrator } from '../server/ai/service.js';
import { createApp } from '../server/app.js';

let server: http.Server;
let baseUrl: string;
let db: IdeaDatabase;

before(async () => {
  db = new IdeaDatabase(':memory:');
  db.seedIfEmpty();
  const ai = new AiOrchestrator();
  ai.updateSettings({ preferredEngine: 'local-studio' });
  const app = createApp(db, ai);

  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  db.db.close();
});

describe('IdeaForge Studio Full-Stack API', () => {
  it('seeds starter ideas and supports search and stage filtering', async () => {
    const res = await fetch(`${baseUrl}/api/ideas`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as { ideas: Array<{ id: string; title: string }> };
    assert.ok(data.ideas.length >= 2);

    const searchRes = await fetch(`${baseUrl}/api/ideas?search=CodeLore`);
    const searchData = (await searchRes.json()) as { ideas: Array<{ title: string }> };
    assert.equal(searchData.ideas.length, 1);
    assert.match(searchData.ideas[0].title, /CodeLore/);
  });

  it('rejects invalid idea prompts and generates a complete blueprint bundle', async () => {
    const badRes = await fetch(`${baseUrl}/api/ideas/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'hi' }),
    });
    assert.equal(badRes.status, 400);

    const res = await fetch(`${baseUrl}/api/ideas/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'An AI rehearsal studio for live musicians that generates isolated backing tracks and tempo maps',
        teamMode: 'solo',
      }),
    });
    assert.equal(res.status, 201);
    const { idea } = (await res.json()) as {
      idea: {
        id: string;
        title: string;
        nodes: unknown[];
        edges: unknown[];
        tasks: unknown[];
        snapshots: unknown[];
      };
    };

    assert.ok(idea.id);
    assert.ok(idea.nodes.length >= 5);
    assert.ok(idea.edges.length >= 4);
    assert.ok(idea.tasks.length >= 5);
    assert.equal(idea.snapshots.length, 1);

    // Remix and verify pre-remix snapshot is created
    const remixRes = await fetch(`${baseUrl}/api/ideas/${idea.id}/remix`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lens: 'B2B Enterprise SaaS' }),
    });
    assert.equal(remixRes.status, 200);
    const remixed = (await remixRes.json()) as {
      idea: { snapshots: Array<{ id: string; versionLabel: string }>; blueprint: { monetization: string } };
    };
    assert.equal(remixed.idea.snapshots.length, 2);
    assert.match(remixed.idea.blueprint.monetization, /B2B/);

    // Restore initial snapshot
    const initialSnap = remixed.idea.snapshots.find((s) => s.versionLabel === 'v1.0')!;
    const restoreRes = await fetch(`${baseUrl}/api/ideas/${idea.id}/snapshots/${initialSnap.id}/restore`, {
      method: 'POST',
    });
    assert.equal(restoreRes.status, 200);

    // Architecture node CRUD + AI suggestion
    const suggestNodeRes = await fetch(`${baseUrl}/api/ideas/${idea.id}/architecture/suggest`, {
      method: 'POST',
    });
    assert.equal(suggestNodeRes.status, 201);
    const { node } = (await suggestNodeRes.json()) as { node: { id: string; x: number; y: number } };

    const moveRes = await fetch(`${baseUrl}/api/ideas/${idea.id}/architecture/nodes/${node.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ x: 450, y: 260 }),
    });
    assert.equal(moveRes.status, 200);
    const moved = (await moveRes.json()) as { node: { x: number; y: number } };
    assert.equal(moved.node.x, 450);
    assert.equal(moved.node.y, 260);

    // Roadmap tasks CRUD + AI suggestion
    const suggestTasksRes = await fetch(`${baseUrl}/api/ideas/${idea.id}/tasks/suggest`, {
      method: 'POST',
    });
    assert.equal(suggestTasksRes.status, 201);
    const suggested = (await suggestTasksRes.json()) as { tasks: Array<{ id: string }> };
    assert.equal(suggested.tasks.length, 3);

    const patchTaskRes = await fetch(`${baseUrl}/api/ideas/${idea.id}/tasks/${suggested.tasks[0].id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'done' }),
    });
    assert.equal(patchTaskRes.status, 200);
    const patchedTask = (await patchTaskRes.json()) as { task: { status: string } };
    assert.equal(patchedTask.task.status, 'done');

    // Streaming SSE Co-Pilot
    const sseRes = await fetch(`${baseUrl}/api/ideas/${idea.id}/copilot/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ persona: 'architect', message: 'Check latency bottlenecks' }),
    });
    assert.equal(sseRes.status, 200);
    const sseText = await sseRes.text();
    assert.match(sseText, /event: meta/);
    assert.match(sseText, /event: delta/);
    assert.match(sseText, /event: done/);

    // Verify messages persisted
    const detailRes = await fetch(`${baseUrl}/api/ideas/${idea.id}`);
    const detailData = (await detailRes.json()) as { idea: { messages: Array<{ role: string }> } };
    assert.equal(detailData.idea.messages.length, 2);

    // Markdown export
    const exportRes = await fetch(`${baseUrl}/api/ideas/${idea.id}/export`);
    assert.equal(exportRes.status, 200);
    const md = await exportRes.text();
    assert.match(md, /## 60-Second Pitch Hook/);
  });

  it('reports and updates AI settings without leaking raw API keys', async () => {
    const res = await fetch(`${baseUrl}/api/settings/ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: 'AIzaTestSecretKey9999',
        model: 'gemini-3.8-flash',
        preferredEngine: 'auto',
      }),
    });
    assert.equal(res.status, 200);
    const status = (await res.json()) as {
      hasApiKey: boolean;
      maskedKey: string;
      activeEngine: string;
      model: string;
    };
    assert.equal(status.hasApiKey, true);
    assert.equal(status.activeEngine, 'gemini');
    assert.equal(status.maskedKey, 'AIza••••9999');
  });
});
