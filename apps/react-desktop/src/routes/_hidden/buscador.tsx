import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/_hidden/buscador')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/_hidden/buscador"!</div>
}
