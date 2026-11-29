import { createFileRoute, Outlet } from '@tanstack/react-router'
import homeLogo from '@/assets/logo.jpg';
import { Header } from '@/components/menu';

export const Route = createFileRoute('/_hidden')({
  component: RouteComponent,
})

function RouteComponent() {
  const logo =
    <img src={homeLogo} alt="" width={100} />;

  const navItems = [
    { tag: "Home", href: "/#banner" },
    { tag: "Inmuebles", href: "/#listadoInmuebles" },
    { tag: "Buscador", href: "/buscador" },
  ];

  return (
    <>
      <Header logo={logo} navItems={navItems} />
      <div className='flex flex-1 flex-col'>
        <Outlet />
      </div>
      <footer className='bg-background-dark text-text-inverse text-lg text-center align-center py-4 mt-4'>
        <span>Home Asesores Inmobiliarios &copy; {new Date().getFullYear()}</span>
      </footer>
    </>
  );
}
