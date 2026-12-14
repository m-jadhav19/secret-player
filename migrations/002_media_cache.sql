CREATE TABLE IF NOT EXISTS player_photos (
  player_id TEXT PRIMARY KEY,
  api_football_id INT,
  photo_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('matched','unmatched','pending')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS club_logos (
  club_key TEXT PRIMARY KEY,
  api_team_id INT,
  logo_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('matched','unmatched','pending')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS api_sessions (
  sid TEXT PRIMARY KEY,
  key_bytes BYTEA NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);