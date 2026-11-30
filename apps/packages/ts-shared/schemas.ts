import { z } from "zod";

//
// USER SCHEMAS AND TYPES
//

export const userSchema = z.object({
    id: z.union([z.number(), z.bigint()]),
    role: z.string(),
    username: z.string(),
    email: z.string().email(),
    password: z.string(),
});
export const userRegistrationSchema = userSchema.pick({ username: true, email: true, password: true });
export const userLoginSchema = userSchema.pick({ username: true, password: true });

export type User = z.infer<typeof userSchema>;
export type UserRegistration = z.infer<typeof userRegistrationSchema>;
export type UserLogin = z.infer<typeof userLoginSchema>;

export const userSessionSchema = z.object({
    id: z.union([z.number(), z.bigint()]),
    user_id: z.union([z.number(), z.bigint()]),
    status: z.enum(["valid", "invalid"]),
    user_agent: z.string().nullable(),
    created_at: z.number(),
    last_used_at: z.number(),
    expires_at: z.number(),
});
export type UserSession = z.infer<typeof userSessionSchema>;

//
// GESTIÓN DE CUENTA
//

// Perfil del usuario autenticado (sin password_hash).
export const userProfileSchema = userSchema
    .pick({ id: true, role: true, username: true, email: true })
    .extend({ created_at: z.number() });
export type UserProfile = z.infer<typeof userProfileSchema>;

export const userChangeEmailSchema = z.object({
    email: z.string().email(),
    current_password: z.string().min(1),
});
export type UserChangeEmail = z.infer<typeof userChangeEmailSchema>;

export const userChangePasswordSchema = z.object({
    current_password: z.string().min(1),
    new_password: z.string().min(8),
});
export type UserChangePassword = z.infer<typeof userChangePasswordSchema>;

// Sesión activa tal como la ve el dueño de la cuenta (nunca incluye el token).
export const userSessionInfoSchema = z.object({
    id: z.union([z.number(), z.bigint()]),
    user_agent: z.string().nullable(),
    created_at: z.number(),
    last_used_at: z.number(),
    expires_at: z.number(),
    current: z.boolean(),
});
export type UserSessionInfo = z.infer<typeof userSessionInfoSchema>;

export const userRoleSchema = z.enum(["user", "admin"]);
export type UserRole = z.infer<typeof userRoleSchema>;

export const userRoleUpdateSchema = z.object({ role: userRoleSchema });
export type UserRoleUpdate = z.infer<typeof userRoleUpdateSchema>;

//
// UPLOADS
//

export const uploadSchema = z.object({
    id: z.union([z.number(), z.bigint()]),
    user_id: z.union([z.number(), z.bigint()]),
    // Los archivos no tienen visibilidad "private": o se usan o están en papelera.
    visibility: z.enum(["public", "to_delete"]),
    mime_type: z.string(),
    size: z.number(),
});
export type Upload = z.infer<typeof uploadSchema>;

//
// INMUEBLE SCHEMAS AND TYPES
//

const publicacionSchema = z.object({
    portada: z.union([z.number(), z.bigint()]),
    titulo: z.string(),
    descripcion: z.string(),
    contacto: z.object({
        nombre: z.string(),
        email: z.string().email().optional(),
        telefono: z.string().optional(),
    }).refine(
        (c) => c.email || c.telefono,
        { message: "Proporciona al menos un email o teléfono de contacto." }
    ),
    carrusel: z.array(z.object({
        imagen_id: z.union([z.number(), z.bigint()]),
        caption: z.string().optional(),
    })),
});
// Tipado plano para el form y lecturas de BD (todos los campos opcionales)
export const inmuebleSchema = z.object({
    id: z.union([z.number(), z.bigint()]),
    user_id: z.union([z.number(), z.bigint()]),
    visibility: z.enum(["public", "private", "to_delete"]),
    tipo: z.enum(["casa", "terreno", "otro"]),
    contrato: z.enum(["venta", "renta"]),
    publicacion: publicacionSchema,
    area00: z.number(),
    precio00: z.number(),
    estado: z.string(),
    municipio: z.string(),
    codigo_postal: z.string(),
    asentamiento: z.string(),
    tipo_asentamiento: z.string(),
    num_exterior: z.string(),
    num_interior: z.string().optional(),

    // keywords manuales de búsqueda (se absorben en search_norm en el backend)
    keywords: z.array(z.string()).default([]),

    // datos casa
    metros_construidos00: z.number().optional(),
    num_areas: z.number().optional(),
    num_recamaras: z.number().optional(),
    num_banos: z.number().optional(),
    num_cocheras: z.number().optional(),
    num_piscinas: z.number().optional(),

    // datos terreno
    regimen_propiedad: z.string().optional(),
    uso_suelo: z.string().optional(),
    metros_frente00: z.number().optional(),
    metros_fondo00: z.number().optional(),

    // Metadatos de la fila (los gestiona el backend).
    created_at: z.number(),
    updated_at: z.number(),
});

export type Inmueble = z.infer<typeof inmuebleSchema>;

// Base compartida entre todas las variantes (sin tipo, casa ni terreno)
const inmuebleBaseFields = {
    visibility: z.enum(["public", "private", "to_delete"]),
    contrato: z.enum(["venta", "renta"]),
    publicacion: publicacionSchema,
    area00: z.number(),
    precio00: z.number(),
    estado: z.string(),
    municipio: z.string(),
    codigo_postal: z.string(),
    asentamiento: z.string(),
    tipo_asentamiento: z.string(),
    num_exterior: z.string(),
    num_interior: z.string().optional(),
    // keywords manuales de búsqueda; opcionales al enviar, presentes al leer
    keywords: z.array(z.string().trim().min(1)).max(30).default([]),
};

const casaInputSchema = z.object({
    ...inmuebleBaseFields,
    tipo: z.literal("casa"),
    metros_construidos00: z.number(),
    num_areas: z.number(),
    num_recamaras: z.number().optional(),
    num_banos: z.number().optional(),
    num_cocheras: z.number().optional(),
    num_piscinas: z.number().optional(),
});

const terrenoInputSchema = z.object({
    ...inmuebleBaseFields,
    tipo: z.literal("terreno"),
    regimen_propiedad: z.string(),
    uso_suelo: z.string(),
    metros_frente00: z.number(),
    metros_fondo00: z.number(),
});

const otroInputSchema = z.object({
    ...inmuebleBaseFields,
    tipo: z.literal("otro"),
});

// Unión discriminada para validación de entrada
export const inmuebleInputSchema = z.discriminatedUnion("tipo", [
    casaInputSchema,
    terrenoInputSchema,
    otroInputSchema,
]);

export type InmuebleInput = z.infer<typeof inmuebleInputSchema>;

// Cambio rápido de visibilidad desde el dashboard. No admite 'to_delete':
// para mover un inmueble a la papelera está DELETE /inmuebles/:id.
export const inmuebleVisibilityUpdateSchema = z.object({
    visibility: z.enum(["public", "private"]),
});
export type InmuebleVisibilityUpdate = z.infer<typeof inmuebleVisibilityUpdateSchema>;

//
// PAPELERA (elementos marcados to_delete, aún dentro del periodo de gracia)
//

export const trashInmuebleSchema = z.object({
    id: z.union([z.number(), z.bigint()]),
    user_id: z.union([z.number(), z.bigint()]),
    username: z.string().optional(),
    tipo: z.enum(["casa", "terreno", "otro"]),
    contrato: z.enum(["venta", "renta"]),
    titulo: z.string(),
    precio00: z.number(),
    estado: z.string(),
    municipio: z.string(),
    updated_at: z.number(),
});
export type TrashInmueble = z.infer<typeof trashInmuebleSchema>;

export const trashUploadSchema = z.object({
    id: z.union([z.number(), z.bigint()]),
    user_id: z.union([z.number(), z.bigint()]),
    username: z.string().optional(),
    mime_type: z.string(),
    size: z.number(),
    deleted_at: z.number(),
});
export type TrashUpload = z.infer<typeof trashUploadSchema>;

//
// BÚSQUEDA DE INMUEBLES (buscador público)
//
// Todos los campos opcionales. precio_*/area_* en centésimas (enteros),
// igual que precio00/area00. Sirve tanto para validar los query params en el
// backend como para tipar/parsear el formulario del buscador en el frontend.
//

export const inmuebleSearchSchema = z.object({
    q: z.string().trim().min(1).optional(),
    tipo: z.enum(["casa", "terreno", "otro"]).optional(),
    contrato: z.enum(["venta", "renta"]).optional(),
    estado: z.string().trim().min(1).optional(),
    municipio: z.string().trim().min(1).optional(),
    precio_min: z.coerce.number().int().min(0).optional(),
    precio_max: z.coerce.number().int().min(0).optional(),
    area_min: z.coerce.number().int().min(0).optional(),
    area_max: z.coerce.number().int().min(0).optional(),
}).refine(
    (s) => s.precio_min == null || s.precio_max == null || s.precio_min <= s.precio_max,
    { message: "precio_min no puede ser mayor que precio_max." },
).refine(
    (s) => s.area_min == null || s.area_max == null || s.area_min <= s.area_max,
    { message: "area_min no puede ser mayor que area_max." },
);

export type InmuebleSearch = z.infer<typeof inmuebleSearchSchema>;

// Tipado plano para estado interno del form
export type InmuebleFormState = Omit<
    z.infer<typeof inmuebleSchema>,
    "id" | "user_id" | "created_at" | "updated_at"
>;

export type InmuebleErrors = Partial<{
    tipo: string;
    contrato: string;
    keywords: string;
    area00: string;
    precio00: string;
    estado: string;
    municipio: string;
    codigo_postal: string;
    asentamiento: string;
    tipo_asentamiento: string;
    num_exterior: string;
    num_interior: string;
    "publicacion.portada": string;
    "publicacion.titulo": string;
    "publicacion.descripcion": string;
    "publicacion.contacto.nombre": string;
    "publicacion.contacto.email": string;
    "publicacion.contacto.telefono": string;
    metros_construidos00: string;
    num_areas: string;
    num_recamaras: string;
    num_banos: string;
    num_cocheras: string;
    num_piscinas: string;
    regimen_propiedad: string;
    uso_suelo: string;
    metros_frente00: string;
    metros_fondo00: string;
}>;

export const validarInmueble = (form: InmuebleFormState): InmuebleErrors => {
    const errors: InmuebleErrors = {};

    const result = inmuebleInputSchema.safeParse(form);
    if (!result.success) {
        for (const issue of result.error.issues) {
            const path = issue.path.join(".");
            const key = path as keyof InmuebleErrors;
            if (!errors[key]) {
                errors[key] = issue.message;
            }
        }
    }

    return errors;
};
