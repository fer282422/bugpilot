const { execFileSync } = require('node:child_process');
const path = require('node:path');

const prismaCli = path.join(__dirname, '..', 'node_modules', 'prisma', 'build', 'index.js');
const testDatabaseUrl = 'file:./test.db';
const environment = { ...process.env, DATABASE_URL: testDatabaseUrl };
execFileSync(
  process.execPath,
  [prismaCli, 'db', 'push', '--skip-generate', '--schema', path.join(__dirname, '..', 'prisma', 'schema.prisma')],
  { stdio: 'inherit', env: environment },
);

process.env.DATABASE_URL = testDatabaseUrl;
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
prisma
  .$connect()
  .then(async () => {
    await prisma.bugHistory.deleteMany();
    await prisma.comment.deleteMany();
    await prisma.bug.deleteMany();
    await prisma.user.deleteMany();
  })
  .catch((error) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
