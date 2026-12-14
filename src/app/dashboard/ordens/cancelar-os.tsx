"use client";

import { alterarStatusOs } from "./actions";

const confirmacaoCancelamento = "Cancelar a OS? Peças baixadas serão estornadas. A cobrança automática será cancelada, mas pagamentos já registrados permanecerão no caixa e exigem ajuste manual.";

export function AlterarStatusOs({ id, status, options }: {
  id: string;
  status: string;
  options: { value: string; label: string }[];
}) {
  return <form action={alterarStatusOs} className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(event) => {
    const destino = new FormData(event.currentTarget).get("destino");
    if (destino === "CANCELADA" && !window.confirm(confirmacaoCancelamento)) event.preventDefault();
  }}>
    <input type="hidden" name="osId" value={id} />
    <label className="form-label">Alterar status<select className="form-input" name="destino" defaultValue={status}>
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select></label><button className="secondary-button" type="submit">Atualizar status</button>
    <p className="w-full text-sm text-slate-500">Ao concluir, as peças serão baixadas mesmo que o estoque fique negativo.</p>
  </form>;
}

export function CancelarOs({ id }: { id: string }) {
  return <form action={alterarStatusOs} onSubmit={(event) => {
    if (!window.confirm(confirmacaoCancelamento)) event.preventDefault();
  }}>
    <input type="hidden" name="osId" value={id} />
    <input type="hidden" name="destino" value="CANCELADA" />
    <button className="text-sm font-medium text-rose-700 hover:underline" type="submit">Cancelar OS</button>
  </form>;
}
