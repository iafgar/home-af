import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/dash/_authenticated/account')({
  component: RouteComponent,
})

function toRaw(display: string): string {
  let [intPart, decPart] = display.replace(/,/g, "").split(".");
  const raw = `${intPart}${decPart ? decPart.substring(0, 2) : "00"}`;
  return raw;
}

function RouteComponent() {
  // return <div>Hello "/dash/account"!</div>

  const xx = [
    "123,123",
    "5,432",
    "98,433.43",
    "0",
    "1",
    "23423.5523423",
  ];

  return (<>
    {xx.map(item => (
      <p>{item} {" => "} {toRaw(item)} { " => "} {Number(toRaw(item)) / 100}</p>
    ))}
  </>);
}