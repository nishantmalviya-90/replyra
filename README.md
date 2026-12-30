# Replyra: AI helpdesk

A full-stack support desk. An AI assistant answers simple questions from the help articles. Everything else is sorted by team, priority and deadline, and reaches a person with a draft reply ready.

**Live website: [replyra.onrender.com](https://replyra.onrender.com)**. Open it and pick a demo account, no sign-up needed. It runs on free hosting, so the first visit after a quiet period takes about a minute to load.

![Landing page](docs/landing.png)

| Agent view | Reports |
| --- | --- |
| ![Agent view](docs/ticket.png) | ![Reports](docs/reports.png) |

## Features

- **AI assistant**: answers simple questions only from help articles, links its source, and lets the customer close the ticket or ask for a person
- **Safety rules in code**: refunds, payments, hacked accounts and urgent tickets always go to a person, whatever the AI says
- **Help center**: public, searchable, and edited by the admin. It also suggests articles while a customer writes a ticket
- **Three roles**: customer, agent and admin, each with its own access rules on the API
- **AI triage**: Gemini suggests category, priority and a summary. Built-in rules take over if it is unavailable
- **AI reply drafts**: placed in the reply box for an agent to edit, never sent automatically
- **Live updates**: tickets, replies and "typing" notices appear on every open screen through Socket.IO
- **Deadlines**: 4, 8, 24 or 72 hours by priority, with late tickets highlighted
- **Quick search**: Ctrl+K jumps to any page, ticket or article
- **Reports**: tickets solved by AI, daily volume, first reply time, share solved on time, ratings and team workload
- **Search, filters and paging** kept in the URL
- **Demo accounts** in one click, isolated from real users and reset about once a day
- Dark and light mode, responsive from 360 px phones to desktop, keyboard friendly, respects reduced motion

## Tech stack

| Part | Tools |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, Motion, Recharts |
| Backend | Node.js, Express, Socket.IO, Zod, JWT in an httpOnly cookie, bcrypt |
| Database | PostgreSQL. Local development uses PGlite, which is Postgres running inside Node |
| AI | Gemini API with a structured JSON answer, validated by Zod |
| Quality | Vitest, Supertest, GitHub Actions, Docker |

## Run it on your computer

You need Node.js 22.22 or newer. No database install and no API key are needed.

```bash
git clone https://github.com/nishantmalviya-90/replyra.git
cd replyra
npm install
npm run dev
```

Open http://localhost:5173 and pick a demo account.

To use Gemini or your own Postgres, copy `.env.example` to `.env` and fill in the values. Text sent to Gemini's free tier can be used by Google to improve its products, so do not enter real customer data.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API on port 4000 and the website on port 5173 |
| `npm test` | Runs the backend and frontend tests |
| `npm run typecheck` | Checks types |
| `npm run build` and `npm start` | Builds and runs one server that serves both the API and the website |
| `docker compose up --build` | Runs the app with PostgreSQL in containers, on port 4000 |

## How it fits together

```mermaid
flowchart LR
  B[Browser: React] -- REST /api --> E[Express API]
  B <-- live updates --> S[Socket.IO]
  E --> S
  E --> D[(PostgreSQL)]
  E -- triage, answers and drafts --> G[Gemini API]
  E -. if Gemini fails .-> R[Keyword rules]
```

## What happens to a new ticket

```mermaid
flowchart TD
  A[Customer sends a ticket] --> B[Saved with instant rules]
  B --> C{Money, safety or urgent?}
  C -- yes --> P[Agent queue]
  C -- no --> D{Does an article answer it?}
  D -- no --> P
  D -- yes --> E[Assistant replies with its source]
  E --> F{Did it solve it?}
  F -- yes --> S[Resolved]
  F -- no --> P
  P --> H[Agent edits the AI draft and sends it]
```
