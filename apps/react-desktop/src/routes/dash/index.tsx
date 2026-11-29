import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/dash/')({
  component: RouteComponent,
  beforeLoad: () => {
    throw Route.redirect({
      to: "/dash/inmuebles/lista",
      // replace: true,
    })
  }
})

function RouteComponent() {
  return (
    <>
    </>
  );
}
