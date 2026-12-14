# Modelo de datos — BugPilot

> Estado: **propuesta** (issue #3). Implementación: `backend/prisma/schema.prisma` (debe corresponder exactamente a la sección 6 de este documento).
> Reglas de referencia: RN-01..RN-20 (`docs/specs/business-rules.md`).

## 1. Diagrama entidad-relación

```mermaid
erDiagram
  USER ||--o{ BUG : "reporta"
  USER |o--o{ BUG : "es asignado"
  USER ||--o{ COMMENT : "escribe"
  USER ||--o{ BUG_HISTORY : "realiza"
  BUG ||--o{ COMMENT : "tiene"
  BUG ||--o{ BUG_HISTORY : "registra"

  USER {
    int id PK
    string name
    string email UK
    string passwordHash
    string role "ADMIN|DEVELOPER"
    boolean active
    boolean isAgent "default false"
    datetime createdAt
  }
  BUG {
    int id PK
    string title
    string description
    string stepsToReproduce "nullable"
    string status "ABIERTO|EN_PROGRESO|RESUELTO|CERRADO"
    string priority "BAJA|MEDIA|ALTA|CRITICA"
    int reporterId FK
    int assigneeId FK "nullable"
    datetime createdAt
    datetime updatedAt
    datetime closedAt "nullable"
  }
  COMMENT {
    int id PK
    int bugId FK
    int authorId FK
    string body
    datetime createdAt
  }
  BUG_HISTORY {
    int id PK
    int bugId FK
    int userId FK
    string field
    string oldValue "nullable"
    string newValue "nullable"
    datetime createdAt
  }
```

Cardinalidades:
- Un usuario reporta 0..N bugs; cada bug tiene exactamente 1 reportero.
- Un usuario puede tener 0..N bugs asignados; cada bug tiene 0..1 asignado.
- Un bug tiene 0..N comentarios y 0..N entradas de historial; cada comentario/entrada pertenece a 1 bug y 1 usuario.

## 2. Entidades

### 2.1 `User`

| Campo | Tipo Prisma | Restricciones | Descripción |
|---|---|---|---|
| `id` | `Int` | PK, autoincremental | Identificador. |
| `name` | `String` | Obligatorio, 2–80 caracteres (Zod) | Nombre visible. |
| `email` | `String` | Obligatorio, **único**, formato email, se guarda en minúsculas y sin espacios | Credencial de login. |
| `passwordHash` | `String` | Obligatorio; hash bcrypt (contraseña en claro ≥ 8, RN-13) | Nunca se expone por la API. |
| `role` | `String` | `ADMIN` \| `DEVELOPER` (constantes + Zod); default `DEVELOPER` | Rol (RN-01). |
| `active` | `Boolean` | Default `true` | `false` = no puede iniciar sesión ni ser asignado (RN-02). |
| `isAgent` | `Boolean` | Default `false`; `true` solo para la cuenta sistema Agente IA (RN-15) | Distingue al agente sin agregar un rol. Se incluye en toda respuesta pública de usuario; no es escribible por API. |
| `createdAt` | `DateTime` | Default `now()` | Fecha de alta. |

### 2.2 `Bug`

| Campo | Tipo Prisma | Restricciones | Descripción |
|---|---|---|---|
| `id` | `Int` | PK, autoincremental | Identificador (se muestra como `#id`). |
| `title` | `String` | Obligatorio, 5–120 caracteres tras `trim` (RN-04) | Resumen del bug. |
| `description` | `String` | Obligatorio, ≥ 10 caracteres tras `trim`; máximo 5000 (límite técnico propuesto) (RN-04) | Descripción detallada. |
| `stepsToReproduce` | `String?` | Opcional, máximo 5000 | Pasos para reproducir. |
| `status` | `String` | `ABIERTO` \| `EN_PROGRESO` \| `RESUELTO` \| `CERRADO`; default `ABIERTO` (RN-03, RN-05) | Estado; solo cambia por `PATCH /bugs/:id/status` (RN-06). |
| `priority` | `String` | `BAJA` \| `MEDIA` \| `ALTA` \| `CRITICA`, obligatorio (RN-04, RN-05) | Prioridad; solo ADMIN la modifica tras crear (RN-08). |
| `reporterId` | `Int` | FK → `User.id`, obligatorio, inmutable | Usuario que creó el bug (RN-03). |
| `assigneeId` | `Int?` | FK → `User.id`, opcional; el usuario debe estar activo al asignar (RN-02) | Responsable; solo ADMIN asigna (RN-07). |
| `createdAt` | `DateTime` | Default `now()` | Fecha de creación. |
| `updatedAt` | `DateTime` | `@updatedAt` | Última modificación. |
| `closedAt` | `DateTime?` | Se fija al pasar a `CERRADO`, se limpia al reabrir (RN-12) | Fecha de cierre. |

### 2.3 `Comment`

| Campo | Tipo Prisma | Restricciones | Descripción |
|---|---|---|---|
| `id` | `Int` | PK, autoincremental | Identificador. |
| `bugId` | `Int` | FK → `Bug.id`, obligatorio | Bug comentado. |
| `authorId` | `Int` | FK → `User.id`, obligatorio | Autor (usuario autenticado). |
| `body` | `String` | 1–2000 caracteres tras `trim` (RN-11) | Texto. **Inmutable**: no hay endpoints de edición ni borrado. |
| `createdAt` | `DateTime` | Default `now()` | Fecha. |

### 2.4 `BugHistory`

| Campo | Tipo Prisma | Restricciones | Descripción |
|---|---|---|---|
| `id` | `Int` | PK, autoincremental | Identificador. |
| `bugId` | `Int` | FK → `Bug.id`, obligatorio | Bug afectado. |
| `userId` | `Int` | FK → `User.id`, obligatorio | Quién hizo el cambio. |
| `field` | `String` | `status` \| `priority` \| `assigneeId` \| `title` \| `description` \| `stepsToReproduce` (RN-10) | Campo modificado. |
| `oldValue` | `String?` | Nullable | Valor anterior serializado como texto (`null` si no había, p. ej. sin asignado). |
| `newValue` | `String?` | Nullable | Valor nuevo serializado como texto (`null` al desasignar). |
| `createdAt` | `DateTime` | Default `now()` | Fecha del cambio. |

Serialización de valores: `status`/`priority` → el código (`"ABIERTO"`); `assigneeId` → el id como texto (`"3"`); `title`/`description`/`stepsToReproduce` → el texto completo. Para `stepsToReproduce`, `oldValue` o `newValue` es `null` al borrar o cuando el valor anterior no existía. La API enriquece la respuesta del historial con el nombre del usuario que hizo el cambio; el front resuelve el nombre del asignado a partir de `GET /users`.

## 3. Índices

| Tabla | Índice | Motivo |
|---|---|---|
| `User` | `email` UNIQUE | Login y unicidad. |
| `User` | `active` | `GET /users?active=true` (selector de asignado). |
| `Bug` | `status` | Filtro de lista y dashboard. |
| `Bug` | `priority` | Filtro de lista y dashboard. |
| `Bug` | `assigneeId` | Filtro y "mis bugs asignados". |
| `Bug` | `reporterId` | Filtro por reportero. |
| `Bug` | `createdAt` | Orden por defecto y "últimos bugs". |
| `Comment` | `(bugId, createdAt)` | Listado cronológico por bug. |
| `BugHistory` | `(bugId, createdAt)` | Listado cronológico por bug. |

## 4. Reglas de integridad

1. **No se borran usuarios; se desactivan** (`active = false`, RN-02). No existe endpoint `DELETE /users`. Todas las FK hacia `User` usan `onDelete: Restrict` para que la BD impida un borrado accidental que rompa el historial.
2. **No se borran bugs** en el MVP (no hay `DELETE /bugs`). FK de `Comment` y `BugHistory` hacia `Bug` con `onDelete: Restrict`.
3. **Historial inmutable** (RN-10): solo se inserta desde los services, dentro de la misma transacción Prisma que modifica el bug; no hay endpoints de edición/borrado.
4. **Comentarios inmutables** (RN-11).
5. Un cambio sin diferencia real (valor nuevo = valor anterior) **no** genera historial.
6. Desactivar un usuario **no** desasigna sus bugs automáticamente; el ADMIN puede reasignarlos.
7. `reporterId` nunca cambia después de crear el bug.
8. Invariantes de estado garantizadas por el service: `status = CERRADO ⇔ closedAt != null`; `status = EN_PROGRESO ⇒ assigneeId != null`.

## 5. Enums en SQLite

Prisma **no soporta `enum` con el conector SQLite**. Por eso `role`, `status` y `priority` son `String` en el schema, y los valores válidos se garantizan con:

```ts
// backend/src/constants.ts
export const ROLES = ["ADMIN", "DEVELOPER"] as const;
export const BUG_STATUS = ["ABIERTO", "EN_PROGRESO", "RESUELTO", "CERRADO"] as const;
export const BUG_PRIORITY = ["BAJA", "MEDIA", "ALTA", "CRITICA"] as const;
export type Role = (typeof ROLES)[number];
export type BugStatus = (typeof BUG_STATUS)[number];
export type BugPriority = (typeof BUG_PRIORITY)[number];
```

y `z.enum(BUG_STATUS)` etc. en los esquemas Zod. Ningún service escribe estos campos con valores que no provengan de las constantes.

## 6. `schema.prisma` propuesto

```prisma
// backend/prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

/// Usuario del sistema. Nunca se borra: se desactiva (RN-02).
model User {
  id           Int      @id @default(autoincrement())
  name         String
  email        String   @unique
  passwordHash String
  /// "ADMIN" | "DEVELOPER" (SQLite no soporta enum)
  role         String   @default("DEVELOPER")
  active       Boolean  @default(true)
  /// Cuenta especial de automatización (RN-15); no editable por clientes.
  isAgent      Boolean  @default(false)
  createdAt    DateTime @default(now())

  reportedBugs   Bug[]        @relation("BugReporter")
  assignedBugs   Bug[]        @relation("BugAssignee")
  comments       Comment[]
  historyEntries BugHistory[]

  @@index([active])
}

model Bug {
  id               Int       @id @default(autoincrement())
  title            String
  description      String
  stepsToReproduce String?
  /// "ABIERTO" | "EN_PROGRESO" | "RESUELTO" | "CERRADO"
  status           String    @default("ABIERTO")
  /// "BAJA" | "MEDIA" | "ALTA" | "CRITICA"
  priority         String
  reporterId       Int
  assigneeId       Int?
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt
  closedAt         DateTime?

  reporter User         @relation("BugReporter", fields: [reporterId], references: [id], onDelete: Restrict)
  assignee User?        @relation("BugAssignee", fields: [assigneeId], references: [id], onDelete: Restrict)
  comments Comment[]
  history  BugHistory[]

  @@index([status])
  @@index([priority])
  @@index([assigneeId])
  @@index([reporterId])
  @@index([createdAt])
}

/// Comentario inmutable (RN-11).
model Comment {
  id        Int      @id @default(autoincrement())
  bugId     Int
  authorId  Int
  body      String
  createdAt DateTime @default(now())

  bug    Bug  @relation(fields: [bugId], references: [id], onDelete: Restrict)
  author User @relation(fields: [authorId], references: [id], onDelete: Restrict)

  @@index([bugId, createdAt])
}

/// Registro inmutable de cambios de un bug (RN-10).
model BugHistory {
  id        Int      @id @default(autoincrement())
  bugId     Int
  userId    Int
  /// "status" | "priority" | "assigneeId" | "title" | "description" | "stepsToReproduce"
  field     String
  oldValue  String?
  newValue  String?
  createdAt DateTime @default(now())

  bug  Bug  @relation(fields: [bugId], references: [id], onDelete: Restrict)
  user User @relation(fields: [userId], references: [id], onDelete: Restrict)

  @@index([bugId, createdAt])
}
```

Variables de entorno relacionadas: `DATABASE_URL="file:./dev.db"` (desarrollo) y `DATABASE_URL="file:./test.db"` (pruebas).

## 7. Datos semilla (referencia para el issue #33)

1 ADMIN, 3 DEVELOPER humanos (uno inactivo para probar RN-02), y `Agente IA` (`agente-ia@bugpilot.dev`, `DEVELOPER`, `isAgent = true`). El seed mantiene sus usuarios y bugs idempotentemente. Además de los bugs generales de demo, crea exactamente 3 bugs `ABIERTO`, sin asignado, cuyo título, descripción y pasos coinciden con `demo-app/PLANTED_BUGS.md` para permitir la asignación manual al agente. Cada respuesta pública de usuario, incluyendo referencias embebidas como reporter, assignee, author e history user, incluye `isAgent`.
