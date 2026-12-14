"use client";

import { useState } from "react";

type Modelo = { id: string; descricao: string; marca: string; modelo: string };
type Objeto = { id: string; tipo: "EQUIPAMENTO" | "VEICULO"; identificadorPrincipal: string; marca: string | null; descricao: string | null; modelo: string | null };
type Veiculo = Objeto & { label: string };

export function EquipamentoFields({ modelos, veiculos, objetoInicial, misto, editavel }: {
  modelos: Modelo[];
  veiculos: Veiculo[];
  objetoInicial: Objeto | null;
  misto: boolean;
  editavel: boolean;
}) {
  const [objetoId, setObjetoId] = useState(objetoInicial?.id ?? "");
  const [modeloId, setModeloId] = useState("");
  const [serie, setSerie] = useState(objetoInicial?.tipo === "EQUIPAMENTO" ? objetoInicial.identificadorPrincipal : "");
  const objeto = veiculos.find((item) => item.id === objetoId) ?? (objetoInicial?.id === objetoId ? objetoInicial : null);
  const modelo = modelos.find((item) => item.id === modeloId);
  const equipamentoExistente = objeto?.tipo === "EQUIPAMENTO";

  return <>
    <label className="form-label">Modelos do equipamento
      <select className="form-input" name="equipamentoCatalogoId" value={modeloId} disabled={!editavel} onChange={(event) => {
        setModeloId(event.target.value);
        if (event.target.value) {
          setObjetoId("");
          setSerie("");
        } else if (objetoInicial) {
          setObjetoId(objetoInicial.id);
          setSerie(objetoInicial.tipo === "EQUIPAMENTO" ? objetoInicial.identificadorPrincipal : "");
        }
      }}>
        <option value="">{objeto ? [objeto.descricao, objeto.modelo].filter(Boolean).join(" · ") || "Não informado" : "Selecione"}</option>
        {modelos.map((item) => <option value={item.id} key={item.id}>{item.descricao} · {item.modelo} · {item.marca}</option>)}
      </select>
    </label>
    <label className="form-label">Marca<input className="form-input" value={modelo?.marca ?? objeto?.marca ?? ""} readOnly /></label>
    {misto && <label className="form-label">Veículo
      <select className="form-input" value={objeto?.tipo === "VEICULO" ? objetoId : ""} disabled={!editavel} onChange={(event) => {
        setObjetoId(event.target.value);
        if (event.target.value) {
          setModeloId("");
          setSerie("");
        }
      }}>
        <option value="">Não informado</option>
        {veiculos.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
      </select>
    </label>}
    {equipamentoExistente ? <>
      {editavel && <input type="hidden" name="objetoId" value={objetoId} />}
      <label className="form-label">Série / IMEI<input className="form-input" name={editavel ? "equipamentoSerie" : undefined} value={serie} maxLength={100} required disabled={!editavel} onChange={(event) => setSerie(event.target.value)} /></label>
      {editavel && <>
        <input type="hidden" name="equipamentoMarca" value="" />
        <input type="hidden" name="equipamentoModelo" value="" />
      </>}
    </> : editavel && <>
      <input type="hidden" name="objetoId" value={objetoId} />
      <label className="form-label">Série / IMEI do novo equipamento
        <input className="form-input" name="equipamentoSerie" maxLength={100} value={serie} required={Boolean(modeloId)} onChange={(event) => {
          setSerie(event.target.value);
          if (event.target.value && objeto?.tipo === "VEICULO") setObjetoId("");
        }} />
      </label>
      <input type="hidden" name="equipamentoMarca" value="" />
      <input type="hidden" name="equipamentoModelo" value="" />
      <p className="text-sm text-slate-500 md:col-span-2 xl:col-span-3">Para cadastrar um novo equipamento, escolha um modelo e informe a série ou IMEI.</p>
    </>}
  </>;
}
