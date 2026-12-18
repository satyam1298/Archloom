# ArchLoom

**ArchLoom** is a full-stack AI Venture, System Architecture & Execution Studio. It turns raw creative software ideas into structured product blueprints, interactive system topology graphs, Kanban execution roadmaps, versioned snapshots, and real-time streaming AI Co-Pilot critiques.

**Live Deployment:** [https://archloom.onrender.com/](https://archloom.onrender.com/)

---

## Core Capabilities

- **AI Spark-to-Blueprint Synthesizer** — Enter a one-sentence software or product spark (with optional team scope and constraints) and generate a full blueprint: 60-second pitch hook, problem statement, solution thesis, unique wedge, target audience, monetization model, tech stack, MVP vs. Phase 2 scope, and a risk/mitigation matrix.
- **5-Axis Viability Radar** — Custom SVG radar scoring ideas across *Novelty*, *Market Pull*, *Feasibility*, *Speed to MVP*, and *Defensibility*.
- **AI Pivot & Remix Engine** — Apply one-click strategic lenses (*10x Simpler Weekend MVP*, *B2B Enterprise SaaS*, *Real-Time Multiplayer*, *Edge / Offline-First AI*) or custom pivots while automatically saving a pre-remix snapshot.
- **Interactive System Architecture Canvas** — Visual node-and-edge diagram across five layers (`client`, `api`, `ai`, `data`, `infra`). Drag nodes to rearrange (persisted to SQLite), link/unlink edges, inspect component responsibilities, or ask AI to propose missing components.
- **Execution Kanban Board** — Four-column task board (`Backlog`, `In Progress`, `Review`, `Shipped`) with phase filtering, hour estimates, progress tracking, and AI-suggested next tasks.
- **Streaming Multi-Persona AI Co-Pilot** — Real-time Server-Sent Events (SSE) chat powered by stateful Gemini Interactions (`previous_interaction_id`) across four personas: **Strategist**, **Architect**, **VC Critic**, and **Growth**.
- **Version Snapshots & Markdown Export** — Create manual checkpoints, restore any previous blueprint + architecture graph state, and export complete blueprints as Markdown or JSON.
- **Dual AI Engine (Zero-Config + Live Gemini)** — Works immediately out of the box via the built-in **Local Studio Demo Engine**, and upgrades seamlessly to live **Google Gemini** (`gemini-3.5-flash-lite` default, `gemini-3.1-flash-lite`, `gemini-3.8-flash`, `gemini-3.1-pro-preview`) via `.env` or the in-app **AI Settings** dialog.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 6, Lucide Icons, CSS Grid/Flexbox, native `<dialog>` modals |
| **Backend** | Node.js 24, Express 5, TypeScript (`tsx`), Zod validation, Server-Sent Events (SSE) |
| **Database** | Built-in `node:sqlite` (`DatabaseSync`) with WAL mode, foreign-key cascades & JSON snapshots |
| **AI SDK** | `@google/genai` Interactions API (`response_format` JSON schemas, stateful `stream: true`) |
| **Testing** | Node native test runner (`tsx --test`) |

---

## Project Structure

```text
archloom/
├── shared/
│   └── types.ts                # Shared TypeScript interfaces & Zod schemas
├── server/
│   ├── ai/
│   │   ├── geminiEngine.ts     # @google/genai Interactions API client & JSON schemas
│   │   ├── localEngine.ts      # Offline deterministic synthesis & streaming fallback
│   │   └── service.ts          # Orchestrator with automatic Flash-Lite & local fallback
│   ├── app.ts                  # Express REST & SSE routes + production static serving
│   ├── db.ts                   # node:sqlite schema, CRUD, transactions & snapshot restore
│   ├── index.ts                # Server entrypoint & EADDRINUSE handling
│   └── seed.ts                 # Starter showcase projects seeded on first boot
├── src/
│   ├── components/             # BlueprintView, ArchitectureCanvas, KanbanBoard, CopilotPanel, etc.
│   ├── styles/studio.css       # Dark studio design system & responsive shell
│   ├── api.ts                  # Typed REST + SSE client
│   ├── App.tsx                 # Main studio workspace
│   └── main.tsx                # React 19 mount
├── tests/
│   └── api.test.ts             # Full-stack API, SQLite & SSE integration tests
├── .env.example                # Environment variable template
├── package.json
└── vite.config.ts
```

---

## Getting Started

### Prerequisites

- **Node.js 24+** (required for built-in `node:sqlite`)
- **npm 10+**
- *(Optional)* A [Google Gemini API Key](https://aistudio.google.com/apikey) for live AI generation

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables (optional)

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

```env
# Optional: Google Gemini API key (if omitted, ArchLoom uses the Local Studio Demo Engine)
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: Default Gemini model (gemini-3.5-flash-lite is fastest & best for Free Tier)
GEMINI_MODEL=gemini-3.5-flash-lite

# Optional: Express server port (defaults to 3001)
PORT=3001

# Optional: SQLite database file path (defaults to ./data/archloom.db)
DB_PATH=./data/archloom.db
```

> **Tip:** You can also enter or test your Gemini API key directly inside the running app via the **AI Settings** button in the top-right header.

### 3. Run in development

```bash
npm run dev
```

- **Frontend (Vite):** `http://localhost:5173`
- **Backend API (Express):** `http://localhost:3001`

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run Express API (`tsx watch`) and Vite dev server concurrently |
| `npm run dev:server` | Run only the backend API in watch mode |
| `npm run dev:client` | Run only the Vite frontend dev server |
| `npm test` | Run backend integration tests (`tsx --test tests/*.test.ts`) |
| `npm run typecheck` | Typecheck both client and server TypeScript configs |
| `npm run build` | Compile server to `dist-server/` and frontend to `dist/` |
| `npm start` | Start production server (`node dist-server/server/index.js`) |

---

## API Overview

| Method & Path | Purpose |
| --- | --- |
| `GET /api/health` | Service health & active AI engine status |
| `GET / POST /api/settings/ai` | Read or update runtime Gemini key, model & routing mode |
| `POST /api/settings/test-ai` | Verify live Gemini API connectivity |
| `GET /api/ideas` | List & search projects (`?search=...&stage=...`) |
| `POST /api/ideas/generate` | Generate full blueprint, architecture graph, tasks & `v1.0` snapshot |
| `GET / PATCH / DELETE /api/ideas/:id` | Read, update metadata/stage, or delete a project |
| `POST /api/ideas/:id/remix` | Remix a blueprint through a strategic lens (auto-snapshots prior state) |
| `GET /api/ideas/:id/export` | Export project as Markdown (`?format=markdown`) or JSON (`?format=json`) |
| `POST / PATCH / DELETE /api/ideas/:id/architecture/*` | Manage nodes, drag positions, edges & AI node suggestions |
| `POST / PATCH / DELETE /api/ideas/:id/tasks/*` | Manage Kanban tasks & AI next-task suggestions |
| `POST /api/ideas/:id/snapshots` & `.../restore` | Save and restore versioned checkpoints |
| `POST /api/ideas/:id/copilot/stream` | SSE token stream for multi-persona AI Co-Pilot |

---

## Production Deployment

Because [server/app.ts](file:///d:/New%20folder/server/app.ts) automatically serves the compiled frontend from `dist/` when present, **ArchLoom** deploys as a single Node.js service:

1. **Runtime:** Ensure your host uses **Node.js 24+** (`node:sqlite` requirement).
2. **Build command:** `npm install && npm run build`
3. **Start command:** `npm start`
4. **Environment variables:** Set `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `PORT`, and point `DB_PATH` to a **persistent disk/volume** (e.g., `/data/archloom.db`) so SQLite data persists across redeploys.
5. **Health check:** `/api/health`
