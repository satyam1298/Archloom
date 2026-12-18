# IdeaForge Studio

**IdeaForge Studio** is a full-stack AI Venture, System Architecture & Execution Studio. It turns raw creative software sparks into structured product blueprints, interactive system architecture graphs, Kanban execution roadmaps, versioned snapshots, and live streaming AI Co-Pilot critiques.

## Stack

- **Frontend**: React 19, TypeScript, Vite, Lucide Icons, custom responsive CSS Grid/Flexbox & native `<dialog>` modals
- **Backend**: Node.js 24, Express 5, TypeScript (`tsx`), Zod validation, Server-Sent Events (SSE)
- **Database**: Built-in `node:sqlite` (`DatabaseSync`) with relational tables, foreign-key cascades, and JSON snapshots (`./data/ideaforge.db`)
- **AI Integration**: Official `@google/genai` Interactions API (`gemini-3.5-flash-lite` default for fast Free Tier execution, plus `gemini-3.1-flash-lite`, `gemini-3.8-flash`, and `gemini-3.1-pro-preview`) with structured JSON outputs (`response_format`), stateful multi-turn `previous_interaction_id`, and SSE streaming — plus a built-in **Local Studio Demo Engine** fallback when no API key is configured.

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **(Optional) Configure Gemini API Key**:
   Copy `.env.example` to `.env` and set `GEMINI_API_KEY`, or enter your key directly in the app's **AI Settings** dialog at runtime.
   ```bash
   cp .env.example .env
   ```

3. **Run development servers (API + Vite frontend)**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:3001`

4. **Run tests & production build**:
   ```bash
   npm test
   npm run typecheck
   npm run build
   ```
