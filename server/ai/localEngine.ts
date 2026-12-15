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

function titleCase(str: string): string {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function inferCategory(prompt: string): string {
  const p = prompt.toLowerCase();
  if (/(code|dev|git|api|sdk|bug|test|repo|terminal|deploy)/.test(p)) return 'Developer Tools';
  if (/(health|med|clinic|patient|fitness|sleep|mental)/.test(p)) return 'Health & Bio';
  if (/(climate|eco|carbon|energy|grid|wildlife|water|farm)/.test(p)) return 'Climate & Civic AI';
  if (/(learn|edu|study|tutor|student|course|quiz)/.test(p)) return 'EdTech & Learning';
  if (/(finance|invoice|budget|tax|pay|crypto|trade)/.test(p)) return 'FinTech';
  if (/(music|video|design|story|game|art|creator|write)/.test(p)) return 'Creative Media';
  if (/(team|meeting|workflow|ops|crm|sales|support)/.test(p)) return 'B2B Productivity';
  return 'AI-Native SaaS';
}

function deriveProjectName(prompt: string): string {
  const stop = new Set([
    'a', 'an', 'the', 'for', 'and', 'or', 'that', 'with', 'into', 'from', 'build', 'create',
    'make', 'app', 'platform', 'tool', 'software', 'system', 'using', 'powered', 'help', 'users',
  ]);
  const words = prompt
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stop.has(w.toLowerCase()));

  const core = words.slice(0, 2).map(titleCase).join('') || 'NexusForge';
  return `${core} AI`;
}

export function generateIdeaLocally(input: GenerateIdeaInput): GeneratedIdeaBundle {
  const category = inferCategory(input.prompt);
  const title = `${deriveProjectName(input.prompt)} — Smart Studio`;
  const trimmed = input.prompt.trim();
  const shortSummary = trimmed.length > 120 ? trimmed.slice(0, 117) + '...' : trimmed;
  const teamNote =
    input.teamMode === 'solo'
      ? 'Scoped for a solo builder using managed APIs and SQLite/serverless storage.'
      : input.teamMode === 'small-team'
        ? 'Designed for a 2–5 person product pod with clear frontend/API/AI boundaries.'
        : 'Architected for enterprise compliance, auditability, and multi-tenant isolation.';

  const blueprint: Blueprint = {
    problem: `Teams and creators trying to solve "${shortSummary}" currently stitch together manual spreadsheets, disconnected tools, and brittle prompts with no persistent feedback loop.`,
    solutionThesis: `An AI-native full-stack workspace tailored for ${category} that turns raw user intent into structured workflows, verifiable artifacts, and continuous execution tracking. ${teamNote}`,
    targetAudience: [
      `Early adopters in ${category} frustrated by manual glue work`,
      'Builders and operators who want transparent AI outputs they can edit directly',
      input.teamMode === 'enterprise' ? 'Cross-functional org leads needing audit trails' : 'Lean teams shipping fast without dedicated ops',
    ],
    uniqueAngle:
      'Combines structured AI synthesis with a directly manipulable canvas and versioned state—keeping the human in control while automating the heavy lifting.',
    monetization:
      'Freemium interactive sandbox; $19–$39/mo Pro creator tier for unlimited AI runs & exports; Team workspace plan with shared history and API webhooks.',
    techStack: [
      'React 19 + TypeScript + Vite',
      'Node.js + Express REST & SSE Streaming',
      'Gemini 3.8 Flash (Interactions API)',
      'SQLite / PostgreSQL Persistent Graph',
      input.constraints ? `Constraint focus: ${input.constraints.slice(0, 60)}` : 'Zod Schema Contracts',
    ],
    mvpScope: [
      `Core intake flow for: ${shortSummary}`,
      'AI structured synthesizer producing editable workspace artifacts',
      'Persistent SQLite storage with instant search and revision snapshots',
      'Streaming AI co-pilot for iterative refinement',
    ],
    phaseTwoScope: [
      'Real-time multiplayer collaboration & comments',
      'External webhooks, Slack/GitHub/Linear integrations',
      'Usage analytics & automated benchmark evaluations',
    ],
    risks: [
      {
        risk: 'Generic AI output feeling detached from real user workflows.',
        severity: 'high',
        mitigation: 'Enforce strict JSON schemas, domain-specific system instructions, and inline manual editing on every generated card.',
      },
      {
        risk: 'Cold-start friction before users input enough context.',
        severity: 'medium',
        mitigation: 'Provide rich interactive starter templates and 1-click remix lenses.',
      },
      {
        risk: 'Token latency or API cost spikes on repeated regenerations.',
        severity: 'low',
        mitigation: 'Use Gemini 3.8 Flash for fast loops, stream long answers via SSE, and version snapshots locally.',
      },
    ],
    pitchHook: `Stop wrestling with blank pages and scattered tools—${title} turns "${shortSummary}" into an interactive, AI-accelerated system from spark to launch.`,
  };

  const hash = Array.from(trimmed).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const scores: ViabilityScores = {
    novelty: 74 + (hash % 19),
    feasibility: 78 + ((hash * 3) % 16),
    marketPull: 72 + ((hash * 7) % 21),
    defensibility: 68 + ((hash * 5) % 22),
    speedToMvp: input.teamMode === 'solo' ? 86 : 78,
  };

  return {
    title,
    tagline: `AI-powered ${category.toLowerCase()} workspace built around: ${shortSummary}`,
    rawPrompt: trimmed,
    category,
    stage: 'blueprint',
    aiMode: 'local-studio',
    blueprint,
    scores,
    nodes: [
      {
        key: 'client',
        label: 'Interactive Studio UI',
        layer: 'client',
        description: 'Responsive React workspace with live streaming panels and visual editors.',
        tech: 'React 19 + TypeScript',
        x: 70,
        y: 130,
      },
      {
        key: 'api',
        label: 'Core Orchestration API',
        layer: 'api',
        description: 'Validates inputs with Zod, persists state, and proxies SSE streams.',
        tech: 'Express + Node 24',
        x: 340,
        y: 130,
      },
      {
        key: 'ai',
        label: 'Gemini Reasoning Engine',
        layer: 'ai',
        description: 'Structured JSON synthesis + multi-turn stateful co-pilot.',
        tech: 'Gemini 3.8 Flash',
        x: 610,
        y: 110,
      },
      {
        key: 'db',
        label: 'Relational & Snapshot DB',
        layer: 'data',
        description: 'Stores entities, edges, tasks, and versioned snapshots.',
        tech: 'SQLite / Postgres',
        x: 610,
        y: 300,
      },
      {
        key: 'worker',
        label: 'Background Export & Jobs',
        layer: 'infra',
        description: 'Handles async evaluations, exports, and webhook delivery.',
        tech: 'Node Worker Queue',
        x: 340,
        y: 300,
      },
    ],
    edges: [
      { sourceKey: 'client', targetKey: 'api', label: 'REST + SSE' },
      { sourceKey: 'api', targetKey: 'ai', label: 'structured prompt' },
      { sourceKey: 'api', targetKey: 'db', label: 'ACID read/write' },
      { sourceKey: 'api', targetKey: 'worker', label: 'async dispatch' },
      { sourceKey: 'worker', targetKey: 'db', label: 'persists results' },
    ],
    tasks: [
      {
        title: 'Define domain schema & SQLite migrations',
        description: 'Model core entities, relationships, and snapshot versioning.',
        phase: 'Week 1: Foundation',
        status: 'backlog',
        priority: 'high',
        estimatedHours: 6,
      },
      {
        title: 'Build Gemini structured synthesis endpoint',
        description: 'Enforce strict JSON schema output with graceful fallback.',
        phase: 'Week 2: Core AI',
        status: 'backlog',
        priority: 'high',
        estimatedHours: 8,
      },
      {
        title: 'Implement SSE streaming Co-Pilot panel',
        description: 'Stream tokens smoothly with persona switching and history.',
        phase: 'Week 2: Core AI',
        status: 'backlog',
        priority: 'medium',
        estimatedHours: 7,
      },
      {
        title: 'Craft interactive workspace canvas & export',
        description: 'Enable direct editing, drag-and-drop, and Markdown/JSON export.',
        phase: 'Week 3: UX & Polish',
        status: 'backlog',
        priority: 'medium',
        estimatedHours: 9,
      },
      {
        title: 'Run end-to-end tests & deploy beta',
        description: 'Verify API contracts, error states, and onboarding flow.',
        phase: 'Week 4: Launch',
        status: 'backlog',
        priority: 'high',
        estimatedHours: 5,
      },
    ],
  };
}

export function remixIdeaLocally(
  existing: IdeaDetail,
  lens: string
): {
  title: string;
  tagline: string;
  category: string;
  aiMode: 'local-studio';
  blueprint: Blueprint;
  scores: ViabilityScores;
} {
  const lower = lens.toLowerCase();
  const blueprint: Blueprint = {
    ...existing.blueprint,
    uniqueAngle: `[Pivot: ${lens}] ${existing.blueprint.uniqueAngle} Now re-centered around "${lens}" as the primary wedge.`,
    mvpScope: [
      `Core "${lens}" capability shipped in v1`,
      ...existing.blueprint.mvpScope.slice(0, 3),
    ],
  };

  let scores = { ...existing.scores };
  if (lower.includes('b2b') || lower.includes('enterprise')) {
    blueprint.monetization =
      'B2B Annual Contract ($499–$2,400/mo per team) with SSO, audit logs, and SLA guarantees.';
    scores = { ...scores, marketPull: Math.min(98, scores.marketPull + 6), speedToMvp: Math.max(55, scores.speedToMvp - 6) };
  } else if (lower.includes('mvp') || lower.includes('weekend') || lower.includes('simple')) {
    blueprint.mvpScope = existing.blueprint.mvpScope.slice(0, 2);
    scores = { ...scores, speedToMvp: Math.min(97, scores.speedToMvp + 12), feasibility: Math.min(96, scores.feasibility + 8) };
  } else if (lower.includes('multiplayer') || lower.includes('social')) {
    blueprint.techStack = [...new Set([...existing.blueprint.techStack, 'WebSockets / CRDT Sync'])];
    scores = { ...scores, novelty: Math.min(97, scores.novelty + 6), defensibility: Math.min(95, scores.defensibility + 7) };
  } else {
    scores = { ...scores, novelty: Math.min(96, scores.novelty + 4) };
  }

  return {
    title: existing.title.includes('(') ? existing.title : `${existing.title} (${lens.slice(0, 22)})`,
    tagline: `${existing.tagline} — Remixed via "${lens}".`,
    category: existing.category,
    aiMode: 'local-studio',
    blueprint,
    scores,
  };
}

export function suggestNodeLocally(idea: IdeaDetail): {
  label: string;
  layer: NodeLayer;
  description: string;
  tech: string;
  x: number;
  y: number;
  connectFromNodeId?: string;
  edgeLabel: string;
} {
  const existingLabels = new Set(idea.nodes.map((n) => n.label.toLowerCase()));
  const candidates: Array<{ label: string; layer: NodeLayer; description: string; tech: string; edgeLabel: string }> = [
    {
      label: 'Semantic Cache & Rate Guard',
      layer: 'infra',
      description: 'Deduplicates repeated AI synthesis calls and enforces per-workspace budgets.',
      tech: 'Redis / LRU Cache',
      edgeLabel: 'caches prompts',
    },
    {
      label: 'Evaluation & Telemetry Pipeline',
      layer: 'ai',
      description: 'Scores AI output quality, latency, and user acceptance signals automatically.',
      tech: 'OpenTelemetry + Eval Runner',
      edgeLabel: 'logs quality metrics',
    },
    {
      label: 'Realtime Collaboration Sync',
      layer: 'api',
      description: 'Broadcasts live cursor and blueprint edits across active team sessions.',
      tech: 'WebSockets + SSE',
      edgeLabel: 'pushes live state',
    },
    {
      label: 'Vector Knowledge Index',
      layer: 'data',
      description: 'Stores semantic embeddings for cross-project search and retrieval.',
      tech: 'gemini-embedding-2 + SQLite',
      edgeLabel: 'semantic retrieval',
    },
  ];

  const pick = candidates.find((c) => !existingLabels.has(c.label.toLowerCase())) || {
    label: `Plugin Gateway #${idea.nodes.length + 1}`,
    layer: 'api' as NodeLayer,
    description: 'Extensible webhook and integration adapter for external developer tools.',
    tech: 'Node.js Webhook Bus',
    edgeLabel: 'dispatches events',
  };

  const anchor = idea.nodes.find((n) => n.layer === 'api') || idea.nodes[0];
  return {
    ...pick,
    x: Math.min(720, (anchor?.x ?? 200) + 120 + ((idea.nodes.length * 47) % 180)),
    y: Math.min(390, 90 + ((idea.nodes.length * 73) % 260)),
    connectFromNodeId: anchor?.id,
  };
}

export function suggestTasksLocally(idea: IdeaDetail): Array<{
  title: string;
  description: string;
  phase: string;
  priority: TaskPriority;
  estimatedHours: number;
}> {
  const existingTitles = new Set(idea.tasks.map((t) => t.title.toLowerCase()));
  const pool: Array<{
    title: string;
    description: string;
    phase: string;
    priority: TaskPriority;
    estimatedHours: number;
  }> = [
    {
      title: `Validate "${idea.blueprint.mvpScope[0] ?? 'core workflow'}" with 5 target users`,
      description: 'Run 15-minute interactive prototype walkthroughs and capture friction points.',
      phase: 'Week 1: Foundation',
      priority: 'high',
      estimatedHours: 4,
    },
    {
      title: `Add structured error recovery for ${idea.nodes[0]?.label ?? 'primary flow'}`,
      description: 'Ensure graceful fallback and clear inline status indicators on API timeouts.',
      phase: 'Week 2: Core AI',
      priority: 'medium',
      estimatedHours: 5,
    },
    {
      title: 'Instrument activation funnel & AI token telemetry',
      description: 'Track Spark -> Blueprint -> Task completion conversion and latency p95.',
      phase: 'Week 3: UX & Polish',
      priority: 'medium',
      estimatedHours: 4,
    },
    {
      title: 'Ship interactive public demo & 60s pitch landing page',
      description: `Lead with hook: "${idea.blueprint.pitchHook.slice(0, 90)}..."`,
      phase: 'Week 4: Launch',
      priority: 'high',
      estimatedHours: 6,
    },
  ];

  const filtered = pool.filter((item) => !existingTitles.has(item.title.toLowerCase()));
  return (filtered.length > 0 ? filtered : pool).slice(0, 3);
}

export function buildLocalCopilotReply(
  idea: IdeaDetail,
  persona: CopilotPersona,
  userMessage: string
): string {
  const topRisk = idea.blueprint.risks[0]?.risk ?? 'adoption friction';
  const mvpFirst = idea.blueprint.mvpScope[0] ?? 'core interactive workflow';
  const nodeList = idea.nodes.map((n) => `${n.label} (${n.tech})`).join(', ');

  switch (persona) {
    case 'architect':
      return [
        `### Systems Architecture Review for **${idea.title}**`,
        '',
        `Looking at your current topology (**${idea.nodes.length} nodes**: ${nodeList || 'none yet'}) and question: _"${userMessage}"_`,
        '',
        `1. **Critical Path Bottleneck**: Keep synchronous AI calls out of database transactions. Stream long-form synthesis over SSE while persisting checkpoints asynchronously.`,
        `2. **Schema & State Integrity**: Your MVP anchor (**${mvpFirst}**) should store structured outputs with explicit schema versions so UI components never crash as prompts evolve.`,
        `3. **Recommended Next Hardening Step**: Add idempotency keys on generation endpoints and cache repeated queries by prompt hash.`,
        '',
        `> _Tip: Connect a Gemini API key in **AI Settings** anytime to unlock live Gemini 3.8 Flash multi-turn architectural deep-dives._`,
      ].join('\n');

    case 'critic':
      return [
        `### VC Devil's Advocate Critique — **${idea.title}**`,
        '',
        `You asked: _"${userMessage}"_. Here is the blunt investment-committee take:`,
        '',
        `- **Biggest Vulnerability**: ${topRisk}`,
        `- **Distribution Question**: Your monetization (*${idea.blueprint.monetization}*) works only if users feel immediate "aha!" value in under 90 seconds before hitting any paywall.`,
        `- **Defensibility Test**: Currently scored **${idea.scores.defensibility}/100** on defensibility. Make sure your product accumulates proprietary workflow state or graph data—not just single-shot prompts.`,
        '',
        `**Actionable Challenge**: Cut half of Phase 2 and prove one obsessive user persona uses **${mvpFirst}** 3x per week.`,
      ].join('\n');

    case 'growth':
      return [
        `### Growth & Launch Playbook — **${idea.title}**`,
        '',
        `Regarding _"${userMessage}"_, here is how to get your first 100 high-signal users:`,
        '',
        `- **Hero Launch Hook**: _"${idea.blueprint.pitchHook}"_`,
        `- **Show-Don't-Tell Loop**: Ship a zero-signup interactive sandbox preloaded with 2 showcase examples so visitors experience the output before creating anything.`,
        `- **Built-in Sharing Artifact**: Let every user export a crisp Markdown/SVG blueprint card with a "Built with ${idea.title}" footer.`,
      ].join('\n');

    case 'strategist':
    default:
      return [
        `### Product Strategy Co-Pilot — **${idea.title}**`,
        '',
        `Great prompt: _"${userMessage}"_.`,
        '',
        `- **Core Wedge**: Double down on **${idea.blueprint.uniqueAngle}**`,
        `- **Immediate MVP Priority**: Focus your next sprint on **${mvpFirst}** (${idea.tasks.filter((t) => t.status !== 'done').length} open tasks remaining on your board).`,
        `- **Viability Snapshot**: Market Pull is **${idea.scores.marketPull}/100** and Speed-to-MVP is **${idea.scores.speedToMvp}/100** — strong signal to ship a tight v1 quickly and iterate with real usage data.`,
      ].join('\n');
  }
}
