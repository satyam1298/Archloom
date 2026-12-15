import 'dotenv/config';
import { IdeaDatabase } from './db.js';
import { AiOrchestrator } from './ai/service.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 3001;

const db = new IdeaDatabase(process.env.DB_PATH || './data/ideaforge.db');
db.seedIfEmpty();

const ai = new AiOrchestrator();
const app = createApp(db, ai);

app.listen(PORT, () => {
  const status = ai.getStatus();
  console.log(
    `IdeaForge Studio API running on http://localhost:${PORT} [AI Engine: ${status.activeEngine}${status.activeEngine === 'gemini' ? ` (${status.model})` : ''}]`
  );
});
