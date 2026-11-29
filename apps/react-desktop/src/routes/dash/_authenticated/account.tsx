import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react';

export const Route = createFileRoute('/dash/_authenticated/account')({
  component: RouteComponent,
})

function formatDisplay(raw: string): string {
    if (!raw && raw !== "0") return "";

    const [intPart, decPart] = raw.split(".");
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

    if (decPart !== undefined) {
        return `${formattedInt}.${decPart.slice(0, 2)}`;
    }
    return formattedInt;
}

function toRaw(display: string): string {
  let [intPart, decPart] = display.replace(/,/g, "").split(".");
  const raw = `${intPart}${decPart ? decPart.substring(0, 2) : "00"}`;
  return raw;
}

function RouteComponent() {
  const [amount, setAmount] = useState<number | null>(null);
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