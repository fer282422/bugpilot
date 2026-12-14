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

La seed de RapiEntrega, una aplicación ficticia de delivery web y móvil, crea `admin@bugpilot.dev` / `Admin123!`, y `ana@bugpilot.dev`, `luis@bugpilot.dev` y `sofia@bugpilot.dev` / `Dev12345!`. Sofía queda inactiva para probar RN-02. También crea `triage-bot@bugpilot.dev` / `Triage123!` con rol DEVELOPER.

Genera 22 bugs con comentarios e historial, incluidos cinco reportes abiertos sin asignar para el triage. Repetir la seed reemplaza los bugs con el prefijo reservado `Demo: ` y sus comentarios e historial.

La seed es solo para el entorno local de desarrollo y demostración.

## Ejecutar y probar

```powershell
npm run dev
npm test
npm run test:coverage
npm run lint
```

La API escucha en `http://localhost:3000/api`; Swagger UI está en `/api/docs`. Las pruebas usan `prisma/test.db`, independiente de la base local.
