import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

const Header = () => {
  return (
    <header className="h-14 bg-background-light border-b border-border-light flex items-center justify-between px-6">
      <h1 className="text-sm font-medium text-text">Dashboard</h1>
      <div className="w-8 h-8 rounded-full bg-gray-200"></div>
    </header>
  );
}

interface SidebarLink {
  label: string;
  to: string;
}

export const Sidebar = ({ links }: { links: SidebarLink[] }) => {
  return (
    <aside className="w-56 bg-background-light border-r border-border-light flex flex-col">
      <div className="p-4 font-semibold text-lg border-b border-border-light">
        Home Asesores Inmobiliarios
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {links.map(({ label, to }) => (
          <Link
            key={label}
            to={to}
            className="block px-3 py-2 rounded-md text-sm text-text hover:bg-background-hover hover:text-text-inverse transition-colors"
            activeProps={{ className: "block px-3 py-2 rounded-md text-sm bg-background-dark text-text-inverse font-medium" }}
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
      <div className="flex h-screen bg-background-dark">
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