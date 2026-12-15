import type {
  Blueprint,
  NodeLayer,
  TaskPriority,
  TaskStatus,
  ViabilityScores,
} from '../shared/types.js';

export interface SeedProjectPayload {
  title: string;
  tagline: string;
  rawPrompt: string;
  category: string;
  stage: 'spark' | 'blueprint' | 'building' | 'launched';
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

export const STARTER_PROJECTS: SeedProjectPayload[] = [
  {
    title: 'CodeLore — Living Codebase Time-Machine',
    tagline: 'Turns git history, PR discussions, and runtime traces into an interactive architectural narrative for new engineers.',
    rawPrompt:
      'An AI developer tool that connects to git commits and pull requests to explain WHY code was written the way it was, building a living architectural story map for onboarding engineers.',
    category: 'Developer Tools',
    stage: 'building',
    blueprint: {
      problem:
        'Engineers spend 40%+ of onboarding time doing archaeology across stale wikis, cryptic git blame lines, and buried PR threads just to understand why fragile systems exist.',
      solutionThesis:
        'CodeLore continuously indexes commit diffs, PR rationale, and module boundaries into a causal timeline and interactive dependency narrative queryable in natural language.',
      targetAudience: [
        'Fast-growing engineering teams (15–200 devs)',
        'Staff engineers tired of repeating architecture lore',
        'Open-source maintainers onboarding contributors',
      ],
      uniqueAngle:
        'Instead of generic "chat with your files" RAG, CodeLore models *architectural decisions over time*—linking every hotfile to the incident or constraint that forced its shape.',
      monetization:
        'Free for public OSS repos; $29/seat/month Pro team workspaces; $1,500/mo self-hosted VPC enterprise tier.',
      techStack: [
        'TypeScript + React 19',
        'Node.js Git AST Indexer',
        'Gemini 3.8 Flash (Structured Synthesis)',
        'SQLite / Postgres + pgvector',
        'GitHub App Webhooks',
      ],
      mvpScope: [
        'GitHub OAuth + single-repo commit & PR ingestion',
        'Interactive module dependency map with "Why does this exist?" inspector',
        'Streaming AI Architecture Historian Q&A with exact commit citations',
        'Auto-generated Day-1 Onboarding Tour per codebase',
      ],
      phaseTwoScope: [
        'Slack/Linear decision linking',
        'PR Risk Radar predicting blast radius before merge',
        'VS Code inline "Lore Lens" hover annotations',
      ],
      risks: [
        {
          risk: 'Repos with sparse PR descriptions yield shallow historical context.',
          severity: 'high',
          mitigation: 'Combine diff structural analysis, test changes, and commit message clustering to infer intent even on weak PRs.',
        },
        {
          risk: 'Large monorepos can spike indexing latency and token spend.',
          severity: 'medium',
          mitigation: 'Use incremental AST hashing and summarize only touched modules per commit window.',
        },
        {
          risk: 'Enterprise security teams hesitate to send source code externally.',
          severity: 'medium',
          mitigation: 'Offer metadata-only indexing mode and zero-retention API options.',
        },
      ],
      pitchHook:
        'Git blame tells you WHO broke the code. CodeLore tells you WHY it was built that way—and cuts developer onboarding from 6 weeks to 4 days.',
    },
    scores: {
      novelty: 84,
      feasibility: 88,
      marketPull: 91,
      defensibility: 79,
      speedToMvp: 82,
    },
    nodes: [
      {
        key: 'web',
        label: 'Lore Explorer UI',
        layer: 'client',
        description: 'Interactive timeline, module map, and onboarding tour reader.',
        tech: 'React 19 + SVG Canvas',
        x: 70,
        y: 120,
      },
      {
        key: 'api',
        label: 'Ingestion & Query API',
        layer: 'api',
        description: 'Handles GitHub webhooks, repo sync, and SSE streaming Q&A.',
        tech: 'Express + TypeScript',
        x: 340,
        y: 120,
      },
      {
        key: 'indexer',
        label: 'Git AST & Diff Worker',
        layer: 'infra',
        description: 'Parses commit graphs, symbol diffs, and hotfile churn.',
        tech: 'Node Worker + Tree-sitter',
        x: 340,
        y: 310,
      },
      {
        key: 'gemini',
        label: 'Gemini Historian Engine',
        layer: 'ai',
        description: 'Synthesizes ADR narratives and answers causal questions.',
        tech: 'Gemini 3.8 Flash',
        x: 620,
        y: 110,
      },
      {
        key: 'store',
        label: 'Decision Graph DB',
        layer: 'data',
        description: 'Stores commits, ADRs, symbol edges, and embeddings.',
        tech: 'SQLite / pgvector',
        x: 620,
        y: 310,
      },
    ],
    edges: [
      { sourceKey: 'web', targetKey: 'api', label: 'REST + SSE stream' },
      { sourceKey: 'api', targetKey: 'gemini', label: 'synthesis prompt' },
      { sourceKey: 'api', targetKey: 'store', label: 'graph lookup' },
      { sourceKey: 'indexer', targetKey: 'store', label: 'writes AST + diffs' },
      { sourceKey: 'gemini', targetKey: 'store', label: 'grounded citations' },
    ],
    tasks: [
      {
        title: 'Build incremental Git commit & PR fetcher',
        description: 'Ingest last 200 commits and linked PR descriptions with rate-limit backoff.',
        phase: 'Week 1: Foundation',
        status: 'done',
        priority: 'high',
        estimatedHours: 8,
      },
      {
        title: 'Design causal Decision Graph schema',
        description: 'Relate files, commits, PRs, and synthesized ADR nodes in SQLite.',
        phase: 'Week 1: Foundation',
        status: 'done',
        priority: 'high',
        estimatedHours: 5,
      },
      {
        title: 'Implement Gemini structured ADR synthesizer',
        description: 'Extract architectural rationale and trade-offs from commit clusters.',
        phase: 'Week 2: Core AI',
        status: 'in_progress',
        priority: 'high',
        estimatedHours: 10,
      },
      {
        title: 'Add streaming Historian Q&A with commit citations',
        description: 'Stream answers via SSE and highlight referenced commits in the sidebar.',
        phase: 'Week 2: Core AI',
        status: 'in_progress',
        priority: 'medium',
        estimatedHours: 7,
      },
      {
        title: 'Build interactive Onboarding Tour player',
        description: 'Step-by-step guided walkthrough of the 5 most critical modules.',
        phase: 'Week 3: UX & Polish',
        status: 'backlog',
        priority: 'medium',
        estimatedHours: 8,
      },
      {
        title: 'Launch GitHub Marketplace beta & docs',
        description: 'Publish 1-click repo install flow and interactive demo sandbox.',
        phase: 'Week 4: Launch',
        status: 'backlog',
        priority: 'high',
        estimatedHours: 6,
      },
    ],
  },
  {
    title: 'PulseMesh — Urban Acoustic & Biodiversity Radar',
    tagline: 'Edge-AI soundscape intelligence turning city microphones and citizen smartphones into real-time noise & wildlife heatmaps.',
    rawPrompt:
      'A civic-tech platform using AI audio classification on edge devices to map urban noise pollution and track migratory bird biodiversity in real time.',
    category: 'Climate & Civic AI',
    stage: 'blueprint',
    blueprint: {
      problem:
        'Cities lack continuous acoustic visibility—relying on expensive manual noise audits while urban biodiversity decline goes unnoticed until habitats collapse.',
      solutionThesis:
        'PulseMesh pairs lightweight on-device sound classification with privacy-preserving spectrogram fingerprints (zero raw voice storage) to stream live urban acoustic maps.',
      targetAudience: [
        'Municipal sustainability & urban planning departments',
        'Environmental researchers & conservation groups',
        'Citizen science communities & eco-campuses',
      ],
      uniqueAngle:
        'Dual-purpose acoustic telemetry: simultaneously tracks harmful construction/traffic decibel spikes and positive biodiversity chorus indexes without ever recording human speech.',
      monetization:
        'Annual municipal SaaS dashboard ($4,000/yr per district) + certified acoustic sensor kits + research data API access.',
      techStack: [
        'React + WebAudio / MapLibre',
        'Node.js + WebSocket Telemetry Gateway',
        'Gemini Multimodal Audio + Edge Classifier',
        'Time-Series SQLite / TimescaleDB',
      ],
      mvpScope: [
        'Browser microphone & sample audio classifier demo',
        'Live spatial heatmap with noise vs wildlife layer toggle',
        'Automated anomaly alert rules for curfew decibel violations',
        'Weekly AI-written civic acoustic digest report',
      ],
      phaseTwoScope: [
        'ESP32 / Raspberry Pi LoRaWAN edge sensor firmware',
        'Predictive quiet-route walking navigation API',
        'Cross-city seasonal migration benchmark portal',
      ],
      risks: [
        {
          risk: 'Privacy concerns around public microphones recording conversations.',
          severity: 'high',
          mitigation: 'Process audio ephemerally in RAM, discard raw PCM immediately, and transmit only anonymized class probabilities + dB metrics.',
        },
        {
          risk: 'Municipal procurement cycles can be slow (6–12 months).',
          severity: 'medium',
          mitigation: 'Start with university campuses and architecture acoustics consultancies for rapid paid pilots.',
        },
      ],
      pitchHook:
        'Cities measure air quality and traffic—PulseMesh unlocks the missing sense: a privacy-first acoustic nervous system for healthier, wilder cities.',
    },
    scores: {
      novelty: 92,
      feasibility: 78,
      marketPull: 76,
      defensibility: 86,
      speedToMvp: 74,
    },
    nodes: [
      {
        key: 'edge',
        label: 'Edge Audio Sampler',
        layer: 'client',
        description: 'Captures 3s sound windows locally and strips speech frequencies.',
        tech: 'WebAudio / Edge TinyML',
        x: 60,
        y: 130,
      },
      {
        key: 'gw',
        label: 'Telemetry Ingestion API',
        layer: 'api',
        description: 'Validates signed sensor pings and dispatches live map updates.',
        tech: 'Express + SSE',
        x: 330,
        y: 130,
      },
      {
        key: 'ai',
        label: 'Acoustic Digest AI',
        layer: 'ai',
        description: 'Classifies rare soundscapes and drafts weekly city reports.',
        tech: 'Gemini 3.8 Flash',
        x: 600,
        y: 110,
      },
      {
        key: 'tsdb',
        label: 'Spatial Time-Series DB',
        layer: 'data',
        description: 'Aggregates decibel curves and species detections per grid cell.',
        tech: 'SQLite / GeoIndex',
        x: 600,
        y: 300,
      },
      {
        key: 'dash',
        label: 'Civic Heatmap Console',
        layer: 'client',
        description: 'Interactive city grid, alert rules, and biodiversity scorecards.',
        tech: 'React + SVG GeoGrid',
        x: 330,
        y: 300,
      },
    ],
    edges: [
      { sourceKey: 'edge', targetKey: 'gw', label: 'anonymized vector' },
      { sourceKey: 'gw', targetKey: 'tsdb', label: 'stores grid metrics' },
      { sourceKey: 'gw', targetKey: 'ai', label: 'anomaly clips' },
      { sourceKey: 'tsdb', targetKey: 'dash', label: 'live heatmap feed' },
      { sourceKey: 'ai', targetKey: 'dash', label: 'civic digest' },
    ],
    tasks: [
      {
        title: 'Implement privacy-safe WebAudio feature extractor',
        description: 'Compute MFCC & dB bands in-browser with zero raw PCM upload.',
        phase: 'Week 1: Foundation',
        status: 'done',
        priority: 'high',
        estimatedHours: 9,
      },
      {
        title: 'Build spatial cell aggregation endpoint',
        description: 'Roll up acoustic events by hex cell and 15-minute window.',
        phase: 'Week 2: Core AI',
        status: 'review',
        priority: 'high',
        estimatedHours: 6,
      },
      {
        title: 'Create AI weekly biodiversity digest generator',
        description: 'Summarize trends, dawn chorus shifts, and noise hotspots.',
        phase: 'Week 2: Core AI',
        status: 'backlog',
        priority: 'medium',
        estimatedHours: 5,
      },
      {
        title: 'Design interactive curfew alert rule builder',
        description: 'Allow planners to configure dB thresholds by zone and hour.',
        phase: 'Week 3: UX & Polish',
        status: 'backlog',
        priority: 'low',
        estimatedHours: 6,
      },
    ],
  },
];
