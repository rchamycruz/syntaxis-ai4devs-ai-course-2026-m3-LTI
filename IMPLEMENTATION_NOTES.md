# LTI ATS – Implementation Notes

## Stack Justification

| Layer     | Technology           | Why                                                                                    |
|-----------|----------------------|----------------------------------------------------------------------------------------|
| Backend   | Node.js + Express    | Minimal setup, fast to scaffold; TypeScript support keeps it type-safe                 |
| Frontend  | React 18 + Vite      | React is the dominant frontend library; Vite replaces CRA with near-instant HMR        |
| Database  | PostgreSQL 16        | Relational model fits ATS entities well; robust, open-source, battle-tested             |
| ORM       | Prisma               | Excellent TypeScript integration, auto-generated types, clean migration workflow        |
| Language  | TypeScript (both)    | Type safety across the full stack reduces integration bugs early                       |

---

## Technologies Used

### Backend
| Tool / Library        | Version  |
|-----------------------|----------|
| Node.js               | 22.x LTS |
| TypeScript            | ^5.6.0   |
| Express               | ^4.21.0  |
| Prisma (ORM)          | ^5.22.0  |
| @prisma/client        | ^5.22.0  |
| cors                  | ^2.8.5   |
| dotenv                | ^16.4.5  |
| tsx (dev runner)      | ^4.19.0  |

### Frontend
| Tool / Library        | Version  |
|-----------------------|----------|
| React                 | ^18.3.0  |
| React DOM             | ^18.3.0  |
| Vite                  | ^5.4.0   |
| @vitejs/plugin-react  | ^4.3.0   |
| TypeScript            | ^5.6.0   |

### Infrastructure
| Tool            | Version      |
|-----------------|--------------|
| PostgreSQL      | 16 (Alpine)  |
| Docker Compose  | v2           |

### Developer Tooling
| Tool    | Purpose                                     |
|---------|---------------------------------------------|
| npm     | Package manager for both projects           |
| Prisma CLI | Database migrations and client generation |
| Docker Desktop | Run PostgreSQL locally without installing |

---

## Parts That Caused the Most Problems

### 1. Prisma client not found on first run

**Problem**: Running `npm run dev` before executing `prisma generate` throws a runtime error because
`@prisma/client` only contains type stubs until the client is generated from `schema.prisma`.
This is not obvious for developers new to Prisma, since the package appears to be installed correctly.

### 2. CORS + Vite proxy alignment

**Problem**: Two separate concerns need to match precisely for development to work:
- Express CORS must allow `http://localhost:5173` (the Vite origin)
- Vite's `server.proxy` must strip the `/api` prefix before forwarding to Express

A mismatch in either side produces cryptic network errors that look like CORS failures
even when the backend is running correctly.

### 3. TypeScript project references in Vite (tsconfig.node.json)

**Problem**: Vite 5 requires a `tsconfig.node.json` referenced from the main `tsconfig.json`
to correctly type-check `vite.config.ts`. Without it, the TypeScript compiler throws an error
about `vite` not being in scope during `tsc` (build step), even though the dev server works fine.

### 4. PostgreSQL connection before migration

**Problem**: Prisma requires the database to exist before running `prisma migrate dev`.
If PostgreSQL is not yet running or the database `lti_ats` does not exist, the migration fails
with an opaque connection error rather than a clear "database not found" message.

---

## How They Were Resolved

### 1. Prisma client not found on first run

**Solution**: Added `db:generate` as a separate npm script and documented it explicitly in the
startup sequence. Developers must run `npm run db:generate` once after `npm install` before
starting the dev server.

**Alternative considered**: Adding `prisma generate` as a `postinstall` hook in `package.json`.
This was discarded because it fails in CI environments where PostgreSQL is not available at
install time. The explicit script is clearer and safer.

**Reference**: [Prisma – Generating the client](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/generating-prisma-client)

### 2. CORS + Vite proxy alignment

**Solution**: The Vite proxy rewrites `/api/*` → `/*` before the request reaches Express:

```ts
// vite.config.ts
proxy: {
  '/api': {
    target: 'http://localhost:3000',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ''),
  },
},
```

Express CORS is restricted to `FRONTEND_URL` (defaults to `http://localhost:5173`) via an
environment variable, so it can be overridden without touching code.

**Decision**: all frontend fetches use `/api/*` paths. This keeps the proxy transparent and
avoids hardcoding the backend URL in any component.

### 3. TypeScript project references in Vite

**Solution**: Created `tsconfig.node.json` that covers only `vite.config.ts` with `composite: true`,
and referenced it from the main `tsconfig.json` via `"references": [{ "path": "./tsconfig.node.json" }]`.
This is the structure recommended by `create-vite` scaffolding.

**Reference**: [Vite – TypeScript](https://vitejs.dev/guide/features.html#typescript)

### 4. PostgreSQL connection before migration

**Solution**: Added `docker-compose.yml` at the project root so developers can start PostgreSQL
with a single command without installing it locally. The `lti_ats` database is created automatically
by the `POSTGRES_DB` environment variable.

The correct startup sequence is:

```bash
docker compose up -d          # Start PostgreSQL
cp .env.example .env          # Set DATABASE_URL
npm install                   # Install dependencies
npm run db:generate           # Generate Prisma client
npm run db:migrate            # Apply migration (creates tables)
npm run dev                   # Start API
```

**Reference**: [Prisma – Connection management](https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections)

---

## How to Run the Project

### Prerequisites
- Node.js 22 LTS
- Docker Desktop (for PostgreSQL)

### Backend

```bash
cd backend
docker compose -f ../docker-compose.yml up -d   # Start DB (run once)
cp .env.example .env                            # Configure connection string
npm install
npm run db:generate
npm run db:migrate -- --name init
npm run dev
# API available at http://localhost:3000
# Health endpoint: http://localhost:3000/health
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# App available at http://localhost:5173
```

---

## Project Structure

```
.
├── backend/
│   ├── prisma/
│   │   └── schema.prisma        # DB schema (Job entity + JobStatus enum)
│   ├── src/
│   │   └── index.ts             # Express entry point + /health endpoint
│   ├── .env.example             # Environment variable template
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── App.tsx              # Dashboard with backend status indicator
│   │   ├── App.css
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts           # Dev server + /api proxy
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   └── package.json
├── docker-compose.yml           # PostgreSQL 16 service
└── IMPLEMENTATION_NOTES.md
```
