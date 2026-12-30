-- Every statement is safe to run again, so the server applies this file on each start.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'agent', 'admin')),
  is_demo       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tickets (
  id                SERIAL PRIMARY KEY,
  subject           TEXT NOT NULL,
  description       TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'pending', 'resolved')),
  priority          TEXT NOT NULL CHECK (priority IN ('urgent', 'high', 'normal', 'low')),
  category          TEXT NOT NULL CHECK (category IN ('billing', 'technical', 'account', 'orders', 'general')),
  customer_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assignee_id       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ai_summary        TEXT NOT NULL DEFAULT '',
  ai_source         TEXT NOT NULL DEFAULT 'rules' CHECK (ai_source IN ('rules', 'gemini')),
  -- TRUE once a person changes category or priority, so AI never overwrites them
  triage_locked     BOOLEAN NOT NULL DEFAULT FALSE,
  due_at            TIMESTAMPTZ NOT NULL,
  first_response_at TIMESTAMPTZ,
  resolved_at       TIMESTAMPTZ,
  rating            INTEGER CHECK (rating BETWEEN 1 AND 5),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id            SERIAL PRIMARY KEY,
  ticket_id     INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body          TEXT NOT NULL,
  is_internal   BOOLEAN NOT NULL DEFAULT FALSE,
  used_ai_draft BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- History of what changed on a ticket, and who changed it. actor_id is NULL for AI.
CREATE TABLE IF NOT EXISTS events (
  id         SERIAL PRIMARY KEY,
  ticket_id  INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  actor_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  detail     TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tickets_customer ON tickets (customer_id);
CREATE INDEX IF NOT EXISTS idx_tickets_assignee ON tickets (assignee_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status_due ON tickets (status, due_at);
CREATE INDEX IF NOT EXISTS idx_messages_ticket ON messages (ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_events_ticket ON events (ticket_id, created_at);

-- ---------- Version 2: help articles and the AI assistant ----------
-- "ADD COLUMN IF NOT EXISTS" upgrades a version 1 database without losing its data.

CREATE TABLE IF NOT EXISTS articles (
  id           SERIAL PRIMARY KEY,
  title        TEXT NOT NULL,
  body         TEXT NOT NULL,
  category     TEXT NOT NULL CHECK (category IN ('billing', 'technical', 'account', 'orders', 'general')),
  -- Phrases customers use, separated by commas. Search and the assistant both read them.
  keywords     TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- none: the assistant was not used       checking: it is looking for an answer
-- answered: it replied, customer decides  solved: the customer said the answer worked
-- handed_over: a person is needed
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS ai_state TEXT NOT NULL DEFAULT 'none'
  CHECK (ai_state IN ('none', 'checking', 'answered', 'solved', 'handed_over'));

ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_ai BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS article_id INTEGER REFERENCES articles(id) ON DELETE SET NULL;
-- Messages from the assistant have no human author
ALTER TABLE messages ALTER COLUMN author_id DROP NOT NULL;
