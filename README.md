# paint-online — collaborative whiteboard

Real-time collaborative drawing boards. No registration: pick a nickname and start drawing together.

## Stack

- **frontend** — React, Vite, Tailwind CSS, Excalidraw, Socket.IO client
- **backend** — Express, Socket.IO, Prisma ORM, PostgreSQL (Supabase)

## Structure

```
paint-online/
├── backend/
│   ├── prisma/schema.prisma   # User, Board, Action models
│   ├── src/index.js           # Express + Socket.IO server
│   ├── src/lib/prisma.js      # PrismaClient singleton
│   ├── .env                   # local secrets (not in git)
│   └── .env.example
└── frontend/
    ├── src/                   # React app
    ├── vite.config.js         # Tailwind, dev proxy to backend
    └── package.json
```

## Getting started

Requires Node.js 20+ and npm.

### Backend

```bash
cd backend
npm install
```

Fill in `backend/.env` with your Supabase connection strings (Project Settings → Database → Connection string):

- `DATABASE_URL` — Transaction pooler, port 6543 (used by the app)
- `DIRECT_URL` — Session pooler, port 5432 (used by Prisma migrations)

Then generate the Prisma client and create the tables:

```bash
npm run prisma:generate
npm run prisma:migrate -- --name init
npm run dev
```

The API runs on `http://localhost:4000` (`GET /api/health` returns `{"ok":true}`).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs on `http://localhost:5173`. In development Vite proxies `/api` and `/socket.io` to the backend.

## Scripts

**backend**

| Script | Description |
| --- | --- |
| `npm run dev` | Start server with watch mode |
| `npm start` | Start server |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:validate` | Validate `schema.prisma` |
| `npm run prisma:migrate` | Run Prisma migrations |
| `npm run prisma:studio` | Open Prisma Studio |

**frontend**

| Script | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Run oxlint |
