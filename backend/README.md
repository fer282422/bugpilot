# BugPilot Backend

API REST local para BugPilot (Node 22, Express, TypeScript, Prisma y SQLite).

## Instalar y configurar

```powershell
npm install
Copy-Item .env.example .env
```

Revisa `JWT_SECRET` en `.env`; debe tener al menos 32 caracteres.

## Migrar y sembrar

```powershell
npm run prisma:migrate -- --name init
npm run seed
```

La seed crea `admin@bugpilot.dev` / `Admin123!`, `ana@bugpilot.dev`, `luis@bugpilot.dev` y `sofia@bugpilot.dev` / `Dev12345!`, además de `agente-ia@bugpilot.dev` / `Agent123!`. Sofía queda inactiva para probar RN-02. Genera 20 bugs generales y los 3 casos de `demo-app/PLANTED_BUGS.md`; repetir la seed reemplaza sus datos de demo.

La seed es solo para el entorno local de desarrollo y demostración.

## Ejecutar y probar

```powershell
npm run dev
npm test
npm run test:coverage
npm run lint
```

La API escucha en `http://localhost:3000/api`; Swagger UI está en `/api/docs`. Las pruebas usan `prisma/test.db`, independiente de la base local.
