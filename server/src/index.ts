import { createServer } from 'node:http';
import { createApp } from './app.ts';
import { config } from './config.ts';
import { db, initDb } from './db.ts';
import { startRealtime } from './realtime.ts';
import { createAdmin, refreshDemoData, seedArticles } from './seed.ts';

await initDb();
// If the server stopped while the assistant was working, a person takes those tickets
await db.query(`UPDATE tickets SET ai_state = 'handed_over' WHERE ai_state = 'checking'`);
await createAdmin();
await seedArticles();
await refreshDemoData();

setInterval(() => refreshDemoData().catch((err) => console.error('Demo refresh failed:', err)), 60 * 60 * 1000).unref();

const server = createServer(createApp());
// The host's proxy reuses connections. Node closes idle ones after 5 seconds, which can surface as a 502 error.
server.keepAliveTimeout = 120_000;
server.headersTimeout = 125_000;
startRealtime(server);
server.listen(config.port, () => {
  console.log(`API ready on http://localhost:${config.port}`);
  console.log(`Database: ${config.databaseUrl ? 'Postgres' : 'local (server/.data)'}  |  AI: ${config.geminiKey ? config.geminiModel : 'built-in rules'}`);
});

// Hosts send SIGTERM before a restart. Finish open requests, then exit.
process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
});
