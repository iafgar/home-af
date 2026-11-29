-- Migración a cookies HttpOnly.
--
-- Hasta ahora los refresh tokens vivían en localStorage, donde cualquier XSS
-- podía leerlos. Se invalidan todas las sesiones existentes: los usuarios
-- vuelven a iniciar sesión y reciben cookies HttpOnly. Así ningún token que
-- haya quedado expuesto en un navegador sigue siendo válido.
UPDATE user_sessions SET status = 'invalid' WHERE status = 'valid';
