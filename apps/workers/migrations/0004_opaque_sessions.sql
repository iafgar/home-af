-- Sesión única opaca + revocación inmediata.
--
-- Antes había dos tokens: un JWT de acceso (15 min) y un refresh token opaco
-- que rotaba en cada /refresh. Eso obligaba a una carrera de refresh en el
-- frontend y dejaba el JWT válido hasta 15 minutos después de cerrar sesión.
--
-- Ahora la cookie contiene un único token opaco. En la base solo se guarda su
-- hash SHA-256; cada petición autenticada comprueba la fila, así que revocar
-- una sesión surte efecto en la siguiente petición.
--
-- Las sesiones existentes dejan de ser válidas: la tabla se recrea y los
-- usuarios vuelven a iniciar sesión (igual que en 0002).

DROP TABLE IF EXISTS user_sessions;

CREATE TABLE user_sessions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash   TEXT NOT NULL UNIQUE,
  status       TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'invalid')),
  user_agent   TEXT,
  ip           TEXT,
  created_at   INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);
