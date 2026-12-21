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
  const [buscaModelo, setBuscaModelo] = useState("");
  const objeto = veiculos.find((item) => item.id === objetoId) ?? (objetoInicial?.id === objetoId ? objetoInicial : null);
  const modelo = modelos.find((item) => item.id === modeloId);
  const equipamentoExistente = objeto?.tipo === "EQUIPAMENTO";
  const normalizar = (valor: string) => valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  const termo = normalizar(buscaModelo.trim());
  const corresponde = (item: Modelo) => normalizar(`${item.descricao} · ${item.modelo} · ${item.marca}`).includes(termo);
  const modelosFiltrados = modelos.filter((item) => item.id === modeloId || corresponde(item));

  return <>
    <div className="grid min-w-0 gap-4 md:col-span-2 md:grid-cols-2 xl:col-span-6">
      {editavel && <label className="form-label">Buscar modelo do equipamento
        <input className="form-input" type="search" value={buscaModelo} onChange={(event) => setBuscaModelo(event.target.value)} placeholder="Digite parte da descrição, modelo ou marca" />
      </label>}
      <label className={`form-label min-w-0${editavel ? "" : " md:col-span-2"}`}>Modelos do equipamento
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
        {modelosFiltrados.map((item) => <option value={item.id} key={item.id}>{item.descricao} · {item.modelo} · {item.marca}</option>)}
      </select>
      </label>
      {termo && !modelos.some(corresponde) && <p className="text-xs text-slate-500 md:col-span-2" role="status">Nenhum modelo encontrado.{modeloId ? " A seleção atual foi mantida." : ""}</p>}
    </div>
    <label className="form-label min-w-0 xl:col-span-2">Marca<input className="form-input" style={{ width: "min(100%, calc(20ch + 1.5rem))" }} value={modelo?.marca ?? objeto?.marca ?? ""} readOnly /></label>
    {misto && <label className="form-label min-w-0 xl:col-span-3">Veículo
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
      <label className="form-label min-w-0 xl:col-span-2">Série / IMEI<input className="form-input" style={{ width: "min(100%, calc(20ch + 1.5rem))" }} name={editavel ? "equipamentoSerie" : undefined} value={serie} maxLength={100} required disabled={!editavel} onChange={(event) => setSerie(event.target.value)} /></label>
      {editavel && <>
        <input type="hidden" name="equipamentoMarca" value="" />
        <input type="hidden" name="equipamentoModelo" value="" />
      </>}
    </> : editavel && <>
      <input type="hidden" name="objetoId" value={objetoId} />
      <label className="form-label min-w-0 xl:col-span-2">Série / IMEI do novo equipamento
        <input className="form-input" style={{ width: "min(100%, calc(20ch + 1.5rem))" }} name="equipamentoSerie" maxLength={100} value={serie} required={Boolean(modeloId)} onChange={(event) => {
          setSerie(event.target.value);
          if (event.target.value && objeto?.tipo === "VEICULO") setObjetoId("");
        }} />
      </label>
      <input type="hidden" name="equipamentoMarca" value="" />
      <input type="hidden" name="equipamentoModelo" value="" />
      <p className="text-sm text-slate-500 md:col-span-2 xl:col-span-12">Para cadastrar um novo equipamento, escolha um modelo e informe a série ou IMEI.</p>
    </>}
  </>;
}
