"use client";

import { useState } from "react";

type Peca = {
  id: string;
  nome: string;
  codigoSku: string;
  codigoFabricante: string | null;
  preco: string;
  precoUnitario: string;
  estoque: string;
};

export function SelecaoPeca({ pecas }: { pecas: Peca[] }) {
  const [selecionada, setSelecionada] = useState("");
  const [valorUnitario, setValorUnitario] = useState("");

  return <>
  <label className="form-label">Peça
      <select className="form-input" name="catalogoId" value={selecionada} required onChange={(event) => {
        const id = event.target.value;
        setSelecionada(id);
        setValorUnitario(pecas.find((peca) => peca.id === id)?.precoUnitario ?? "");
      }}>
        <option value="">Selecione</option>
        {pecas.map((peca) => <option key={peca.id} value={peca.id}>{peca.nome} · {peca.codigoSku}{peca.codigoFabricante ? ` / ${peca.codigoFabricante}` : ""} · {peca.preco} · Estoque {peca.estoque}</option>)}
      </select>
  </label>
  <label className="form-label">Quantidade<input className="form-input" name="quantidade" defaultValue="1" required /></label>
  <label className="form-label">Valor unitário (R$)<input className="form-input" name="valorUnitario" placeholder="0,00" value={valorUnitario} onChange={(event) => setValorUnitario(event.target.value)} required /></label>
  </>;
}
