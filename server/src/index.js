import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

async function start() {
  try {
    await connectDB();
    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`MediMe API listening on http://localhost:${env.port} (${env.nodeEnv}, AI: ${env.openaiApiKey && env.openaiModel ? 'configured' : 'demo'})`);
    });

    const shutdown = async (signal) => {
      console.log(`\n${signal} received. Closing MediMe API…`);
      server.close(async () => {
        await disconnectDB().catch(() => {});
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Failed to start MediMe API:', error.message);
    process.exit(1);
  }
}

start();
