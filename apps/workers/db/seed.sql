-- Seed para desarrollo local: `npm run seed`
-- Usuario admin (contraseña: admin1234 — cámbiala o crea usuarios con POST /users/register).
-- Re-ejecutable gracias a INSERT OR IGNORE.

INSERT OR IGNORE INTO users (id, role, username, email, password_hash)
VALUES (
    1,
    'admin',
    'admin',
    'admin@home-af.local',
    'pbkdf2$100000$cc3f67ce7367dc92aba06e5bad3ae077$afaa6cbd235e86a082cfb7c364cef5801576afbc7b3e685ffb7bdad2f805a9d9'
);
