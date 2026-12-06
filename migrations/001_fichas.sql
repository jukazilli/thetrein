BEGIN;
CREATE TABLE IF NOT EXISTS treino_catalogo (
  key text PRIMARY KEY,
  prescription jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS treino_fichas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL,
  seed_key text,
  name text NOT NULL,
  templates jsonb NOT NULL DEFAULT '[]',
  archived boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 1,
  UNIQUE(owner_id, seed_key),
  UNIQUE(owner_id,id)
);
CREATE TABLE IF NOT EXISTS treino_execucoes (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  plan_id uuid NOT NULL,
  snapshot jsonb NOT NULL,
  results jsonb NOT NULL DEFAULT '{}',
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  revision integer NOT NULL DEFAULT 1,
  FOREIGN KEY(owner_id,plan_id) REFERENCES treino_fichas(owner_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS treino_em_andamento ON treino_execucoes(owner_id) WHERE finished_at IS NULL;
COMMIT;
