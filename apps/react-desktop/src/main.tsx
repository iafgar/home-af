import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/index.css'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { routeTree } from "./routeTree.gen";
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PageLoader } from '@/components/ui/skeleton';

// Limpieza única: versiones anteriores guardaban los tokens en localStorage.
// Ahora viven en cookies HttpOnly y estos valores ya no se usan.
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>
)
