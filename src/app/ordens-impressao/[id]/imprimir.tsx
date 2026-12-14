"use client";

export function Imprimir() {
  return <button type="button" className="primary-button" onClick={() => window.print()}>Imprimir</button>;
}
