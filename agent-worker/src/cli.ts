import { createBugPilotClient } from './api.js';
import { createCoderExecutor } from './coder.js';
import { readConfig } from './config.js';
import { createGitWorkspaceFactory } from './git-workspace.js';
import { AgentWorker } from './worker.js';

const logger = {
  info(message: string) {
    process.stdout.write(`[${new Date().toISOString()}] ${message}\n`);
  },
  error(message: string) {
    process.stderr.write(`[${new Date().toISOString()}] ERROR: ${message}\n`);
  },
};

async function main() {
  const config = readConfig();
  const worker = new AgentWorker(
    config,
    createBugPilotClient({
      baseUrl: config.apiUrl,
      email: config.agentEmail,
      password: config.agentPassword,
    }),
    createCoderExecutor(config),
    createGitWorkspaceFactory(config),
    logger,
  );
  const once = process.argv.slice(2).includes('--once');
  do {
    try {
      const result = await worker.runOnce();
      logger.info(`Ciclo finalizado: ${result.found} encontrados, ${result.resolved} resueltos.`);
    } catch (error) {
      logger.error(error instanceof Error ? error.message : String(error));
      if (once) process.exitCode = 1;
    }
    if (!once) await new Promise((resolve) => setTimeout(resolve, config.pollIntervalMs));
  } while (!once);
}

main().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
