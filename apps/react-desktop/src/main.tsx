import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/index.css'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { routeTree } from "./routeTree.gen";
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PageLoader } from '@/components/ui/skeleton';
import { invalidateProfile } from '@/lib/session';
import {
  consumeSessionExpired,
  markSessionEnding,
  onRemoteLogout,
  onSessionExpired,
} from '@/lib/session-events';

// Limpieza única: versiones anteriores guardaban tokens en localStorage.
// Ahora la sesión vive en una cookie HttpOnly y estos valores ya no se usan.
localStorage.removeItem("access_token");
localStorage.removeItem("refresh_token");
localStorage.removeItem("user_id");

const queryClient = new QueryClient();

const router = createRouter({
  routeTree,
  defaultNotFoundComponent: () => (<>Global not found</>),
  defaultPendingComponent: () => <PageLoader label="Cargando la página…" />,
  defaultPendingMs: 150,
  defaultPendingMinMs: 400,
});

// Cualquier 401 (sesión revocada desde otro dispositivo, expirada o cerrada
// con logout-all) limpia el perfil cacheado y vuelve a login. El latch evita
// redirigir varias veces si llegan varios 401 en paralelo.
function handleSessionLost() {
  markSessionEnding();
  invalidateProfile();
  if (router.state.location.pathname === "/dash/login") return;
  if (!consumeSessionExpired()) return;
  void router.navigate({ to: "/dash/login" });
}

onSessionExpired(handleSessionLost);
onRemoteLogout(handleSessionLost);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>
)
