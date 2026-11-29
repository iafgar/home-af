import { createFileRoute, Outlet } from '@tanstack/react-router'
import { Header, type NavItem } from '@/components/menu';

export const Route = createFileRoute('/_hidden')({
  component: RouteComponent,
})

function RouteComponent() {
  const navItems: NavItem[] = [
    { label: "Inicio", to: "/", hash: "banner" },
    { label: "Inmuebles", to: "/", hash: "listadoInmuebles" },
    { label: "Buscador", to: "/buscador" },
  ];

  return (
    <>
      <Header navItems={navItems} />
      <div className="flex flex-1 flex-col">
        <Outlet />
      </div>
      <footer className="border-t border-sidebar-border bg-brand text-sidebar-muted">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-8 text-sm sm:flex-row sm:px-6 lg:px-8">
          <span>Home Asesores Inmobiliarios &copy; {new Date().getFullYear()}</span>
          <span className="text-xs text-sidebar-muted/80">Asesoría inmobiliaria profesional</span>
        </div>
      </footer>
    </>
  );
}
