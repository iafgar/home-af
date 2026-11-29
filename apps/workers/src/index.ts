import { Hono } from "hono";
import users from "./routes/users";
import admin from "./routes/admin";
import uploads from "./routes/uploads";
import inmuebles from "./routes/inmuebles";
import type { AppEnv } from "./middleware/auth";

const app = new Hono<AppEnv>();

app.route("/api/v1/users", users);
app.route("/api/v1/admin", admin);
app.route("/api/v1/uploads", uploads);
app.route("/api/v1/inmuebles", inmuebles);

app.notFound((c) => c.json({ success: false, message: "Ruta no encontrada." }, 404));

app.onError((err, c) => {
    console.error(err);
    return c.json({ success: false, message: "Error en el servidor." }, 500);
});

export default app;

// touch
