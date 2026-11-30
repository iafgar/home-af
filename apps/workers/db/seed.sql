-- Seed para desarrollo local: `npm run db:seed`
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

-- Inmueble de ejemplo publicado (aparece en la página pública).
INSERT OR IGNORE INTO inmuebles (
    id, user_id, visibility, tipo, contrato, publicacion, keywords,
    area00, precio00, estado, municipio, codigo_postal, asentamiento, tipo_asentamiento,
    num_exterior, num_interior,
    metros_construidos00, num_areas, num_recamaras, num_banos, num_cocheras, num_piscinas
) VALUES (
    1, 1, 'public', 'casa', 'venta',
    '{"portada":0,"titulo":"Casa moderna en colonia tranquila","descripcion":"Hermosa casa de una planta con jardín, cocina integral y acabados de primera. Lista para habitar.","contacto":{"nombre":"Home Asesores","email":"contacto@home-af.local","telefono":"555-123-4567"},"carrusel":[]}',
    '["piscina","jardín","planta baja","baño completo"]',
    12000, 250000000, 'Querétaro', 'Querétaro', '76000', 'Centro Histórico', 'Colonia',
    '123', NULL,
    9500, 3, 3, 2, 1, NULL
);

-- Inmueble privado: NO debe aparecer en GET /inmuebles/list (solo visibility=public).
INSERT OR IGNORE INTO inmuebles (
    id, user_id, visibility, tipo, contrato, publicacion, keywords,
    area00, precio00, estado, municipio, codigo_postal, asentamiento, tipo_asentamiento,
    num_exterior, num_interior,
    regimen_propiedad, uso_suelo, metros_frente00, metros_fondo00
) VALUES (
    2, 1, 'private', 'terreno', 'renta',
    '{"portada":0,"titulo":"Terreno plano en zona de crecimiento","descripcion":"Terreno plano, listo para construir, con todos los servicios en la calle.","contacto":{"nombre":"Home Asesores","telefono":"555-123-4567"},"carrusel":[]}',
    '["esquina","agua","vigilancia"]',
    45000, 8000000, 'Querétaro', 'Corregidora', '76900', 'Juriquilla', 'Fraccionamiento',
    'S/N', NULL,
    'Privada', 'Habitacional', 1800, 2500
);
