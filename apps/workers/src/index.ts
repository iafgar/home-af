import { Hono } from "hono";
import users from "./routes/users";
import admin from "./routes/admin";
import uploads from "./routes/uploads";
import inmuebles from "./routes/inmuebles";
import trash from "./routes/trash";
import internal from "./routes/internal";
import type { AppEnv } from "./middleware/auth";
import { purgar } from "./purge";
import type { Env } from "./env";

const app = new Hono<AppEnv>();

app.route("/api/v1/users", users);
app.route("/api/v1/admin", admin);
app.route("/api/v1/uploads", uploads);
app.route("/api/v1/inmuebles", inmuebles);
app.route("/api/v1/trash", trash);
app.route("/api/v1/internal", internal);

app.notFound((c) => c.json({ success: false, message: "Ruta no encontrada." }, 404));

app.onError((err, c) => {
    console.error(err);
    return c.json({ success: false, message: "Error en el servidor." }, 500);
});

export default {
    fetch: (request: Request, env: Env, ctx: ExecutionContext) => app.fetch(request, env, ctx),
    // Cron Trigger de Cloudflare (ver wrangler.jsonc): misma purga que el
    // endpoint interno, sin pasar por HTTP.
    scheduled: (_controller: ScheduledController, env: Env, ctx: ExecutionContext) => {
        ctx.waitUntil(
            purgar(env)
                .then((counts) => console.log("purga automática:", JSON.stringify(counts)))
                .catch((error) => console.error("purga automática falló:", error)),
        );
    },
} satisfies ExportedHandler<Env>;

// touch
