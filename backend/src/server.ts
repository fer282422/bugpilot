import { app } from './app';
import { config } from './config/env';

app.listen(config.port, () => {
  process.stdout.write(`BugPilot API escuchando en http://localhost:${config.port}/api\n`);
});
