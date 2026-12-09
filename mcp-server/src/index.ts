import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { BugPilotApi, readApiConfig } from './api.js';
import { createServer, readAllowedTools } from './server.js';

const server = createServer(
  new BugPilotApi(readApiConfig(process.env)),
  readAllowedTools(process.env.BUGPILOT_TOOLS),
);
try {
  await server.connect(new StdioServerTransport());
} catch {
  process.stderr.write('No se pudo iniciar el servidor MCP de BugPilot.\n');
  process.exitCode = 1;
}
