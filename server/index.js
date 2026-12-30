import { createApp } from './app.js';
import { config } from './config.js';
import { runtimeManager } from './runtime/manager.js';
import { flushMetricsQueue } from './analytics/repository.js';

const app = await createApp();

try {
  await app.listen({ port: config.port, host: config.host });
  console.log(`Zharforge is running at ${config.publicOrigin}`);
  runtimeManager.resumeAll().then(() => {
    console.log('Runtime ready.');
  }).catch((error) => {
    console.error(`Runtime resume failed: ${error?.message || 'unknown error'}`);
  });
} catch (error) {
  if (error?.code === 'EADDRINUSE') {
    console.error(`Port ${config.port} is already in use. Stop the other process or change PORT in .env.`);
  } else {
    console.error(`Server error: ${error?.message || 'unknown error'}`);
  }
  process.exit(1);
}

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  await runtimeManager.stopAll({ preserveDesired: true }).catch(() => {});
  flushMetricsQueue();
  await app.close().catch(() => {});
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
