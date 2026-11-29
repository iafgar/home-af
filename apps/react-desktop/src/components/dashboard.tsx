import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ApiEndpoints } from "@/lib/api";
import { invalidateProfile } from "@/lib/session";

const Header = () => {
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await ApiEndpoints.v1.users.logout();
    invalidateProfile();
    navigate({ to: "/dash/login" });
  };

  return (
    <header className="h-14 shrink-0 bg-white border-b border-gray-200 flex items-center justify-between px-6">
      <h1 className="text-sm font-medium text-gray-800">Dashboard</h1>
      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        className="text-sm font-medium text-red-600 underline underline-offset-2 transition hover:text-red-700 disabled:opacity-50"
      >
        {loggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
      </button>
    </header>
  );
}

interface SidebarLink {
  label: string;
  to: string;
}

export const Sidebar = ({ links }: { links: SidebarLink[] }) => {
  return (
    <aside className="w-56 shrink-0 bg-background-dark text-text-inverse border-r border-space-indigo-700 flex flex-col">
      <div className="p-4 font-semibold text-lg border-b border-space-indigo-700">
        Home Asesores Inmobiliarios
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {links.map(({ label, to }) => (
          <Link
            key={label}
            to={to}
            className="block px-3 py-2 rounded-md text-sm text-space-indigo-100 hover:bg-space-indigo-700 hover:text-white transition-colors"
            activeProps={{ className: "block px-3 py-2 rounded-md text-sm bg-space-indigo-600 text-white font-medium" }}
          >
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

export const Dashboard = ({ links, children }: { links: SidebarLink[], children?: ReactNode }) => {

  return (
    <>
      <div className="flex h-screen bg-gray-100">
        <Sidebar links={links} />
        <div className="flex-1 flex flex-col overflow-x-auto overflow-y-hidden">
          <Header />
          <main className="flex-1 overflow-y-auto p-6">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}