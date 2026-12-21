"use client";

import { useState } from "react";

type Cliente = {
  id: string;
  nomeRazao: string;
  documento: string | null;
  ativo: boolean;
};

export function SelecaoCliente({ clientes, clienteInicial, editavel }: {
  clientes: Cliente[];
  clienteInicial: string;
  editavel: boolean;
}) {
  const [selecionado, setSelecionado] = useState(clienteInicial);
  const [documento, setDocumento] = useState(
    clientes.find((cliente) => cliente.id === clienteInicial)?.documento ?? "",
  );
  const [buscando, setBuscando] = useState(false);
  const digitos = documento.replace(/\D/g, "");
  const resultados = buscando && documento
    ? clientes.filter((cliente) => digitos && cliente.documento?.replace(/\D/g, "").includes(digitos))
    : clientes;

  return <>
    <label className="form-label min-w-0 xl:col-span-4">Cliente
      <select className="form-input" name="clienteId" value={selecionado} required disabled={!editavel} onChange={(event) => {
        const id = event.target.value;
        setSelecionado(id);
        setDocumento(clientes.find((cliente) => cliente.id === id)?.documento ?? "");
        setBuscando(false);
      }}>
        <option value="">Selecione</option>
        {resultados.map((cliente) => <option value={cliente.id} key={cliente.id}>{cliente.nomeRazao}{cliente.ativo ? "" : " (inativo)"}</option>)}
      </select>
    </label>
    <label className="form-label min-w-0 xl:col-span-2">CNPJ/CPF
      <input className="form-input" style={{ width: "min(100%, calc(15ch + 1.5rem))" }} type="text" inputMode="numeric" maxLength={18} placeholder="Buscar CNPJ/CPF" value={documento} disabled={!editavel} onChange={(event) => {
        const valor = event.target.value;
        const numeros = valor.replace(/\D/g, "");
        const exatos = numeros ? clientes.filter((cliente) => cliente.documento?.replace(/\D/g, "") === numeros) : [];
        setDocumento(valor);
        setBuscando(true);
        setSelecionado(exatos.length === 1 ? exatos[0].id : "");
      }} />
      {buscando && documento && resultados.length === 0 && <span className="text-xs text-slate-500">Nenhum cliente encontrado.</span>}
      {buscando && resultados.length > 0 && !selecionado && documento && <span className="text-xs text-slate-500">Selecione o cliente na lista.</span>}
    </label>
  </>;
}
