const { execFileSync } = require('node:child_process');
const path = require('node:path');

const prismaCli = path.join(__dirname, '..', 'node_modules', 'prisma', 'build', 'index.js');
execFileSync(
  process.execPath,
  [prismaCli, 'db', 'push', '--schema', path.join(__dirname, '..', 'prisma', 'schema.prisma')],
  { stdio: 'inherit', env: { ...process.env, DATABASE_URL: 'file:./test.db' } },
);
