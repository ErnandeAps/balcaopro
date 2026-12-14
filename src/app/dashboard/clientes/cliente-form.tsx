"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { aplicarEnderecoCep } from "@/lib/endereco-cep";
import { salvarCliente } from "./actions";

export type ClienteFormData = {
  id: string;
  tipoPessoa: "PF" | "PJ";
  nomeRazao: string;
  documento: string;
  inscricaoEstadual: string;
  telefone: string;
  whatsapp: string;
  email: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  limiteCredito: string;
  observacoes: string;
  ativo: boolean;
};

const blank: ClienteFormData = {
  id: "", tipoPessoa: "PF", nomeRazao: "", documento: "", inscricaoEstadual: "", telefone: "",
  whatsapp: "", email: "", cep: "", logradouro: "", numero: "", complemento: "",
  bairro: "", cidade: "", uf: "", limiteCredito: "0.00", observacoes: "", ativo: true,
};

const enderecoCepSchema = z.object({
  logradouro: z.string(), bairro: z.string(), cidade: z.string(), uf: z.string(),
});

export function ClienteForm({ cliente }: { cliente?: ClienteFormData }) {
  const [values, setValues] = useState<ClienteFormData>(cliente ?? blank);
  const [message, setMessage] = useState("");
  const [lookup, setLookup] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [cepMessage, setCepMessage] = useState("");
  const [cepLookup, setCepLookup] = useState(false);
  const [cepAttempt, setCepAttempt] = useState(0);
  const [cepPermitido, setCepPermitido] = useState(false);
  const valuesRef = useRef(values);
  const cnpj = values.documento.replace(/\D/g, "");
  const cep = values.cep.replace(/\D/g, "");

  useEffect(() => { valuesRef.current = values; }, [values]);

  useEffect(() => {
    if (values.tipoPessoa !== "PJ" || cnpj.length !== 14 || (attempt === 0 && cnpj === cliente?.documento?.replace(/\D/g, ""))) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLookup("Consultando CNPJ...");
      setMessage("");
      try {
        const response = await fetch("/api/cnpj", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cnpj }),
          signal: controller.signal,
        });
        const result: unknown = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          const error = result && typeof result === "object" && "erro" in result ? String(result.erro) : "Não foi possível consultar o CNPJ.";
          setMessage(error);
          return;
        }
        if (!result || typeof result !== "object") throw new Error("Resposta inválida.");
        const obj = result as Record<string, unknown>;
        if (typeof obj.cep === "string" && obj.cep) {
          setCepPermitido(false);
          setCepLookup(false);
          setCepMessage("");
        }
        setValues((current) => {
          if (current.documento.replace(/\D/g, "") !== cnpj) return current;
          const updates: Partial<ClienteFormData> = {};
          for (const key of ["nomeRazao", "telefone", "email", "cep", "logradouro", "numero", "complemento", "bairro", "cidade", "uf"] as const) {
            if (typeof obj[key] === "string" && obj[key]) updates[key] = obj[key];
          }
          return { ...current, ...updates };
        });
        setMessage("Dados consultados. Revise antes de salvar.");
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error(error);
          setMessage("Consulta indisponível. Preencha os dados manualmente.");
        }
      } finally {
        if (!controller.signal.aborted) setLookup("");
      }
    }, 500);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [cnpj, values.tipoPessoa, cliente?.documento, attempt]);

  useEffect(() => {
    if (!cepPermitido || cep.length !== 8) return;
    const controller = new AbortController();
    const initial = valuesRef.current;
    const timer = setTimeout(async () => {
      setCepLookup(true);
      setCepMessage("");
      try {
        const response = await fetch("/api/cep", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cep }),
          signal: controller.signal,
        });
        const result: unknown = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setCepMessage(result && typeof result === "object" && "erro" in result ? String(result.erro) : "Não foi possível consultar o CEP.");
          return;
        }
        const endereco = enderecoCepSchema.parse(result);
        setValues((current) => aplicarEnderecoCep(current, initial, endereco, cep));
        setCepMessage("Endereço consultado. Confira e informe o número e complemento.");
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error(error);
          setCepMessage("Consulta indisponível. Preencha o endereço manualmente.");
        }
      } finally {
        if (!controller.signal.aborted) setCepLookup(false);
      }
    }, 500);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [cep, cepPermitido, cepAttempt]);

  function field(name: keyof ClienteFormData, label: string, type = "text") {
    const maxLength = name === "documento"
      ? values.tipoPessoa === "PJ" ? 14 : 11
      : name === "inscricaoEstadual" ? 10 : undefined;
    return (
      <label className="form-label" key={name}>
        {label}
        <input
          className="form-input"
          name={name}
          type={type}
          inputMode={name === "documento" || name === "inscricaoEstadual" ? "numeric" : undefined}
          maxLength={maxLength}
          value={String(values[name])}
          onChange={(event) => {
            if (name === "documento") {
              setMessage("");
              setLookup("");
            }
            if (name === "cep") {
              setCepMessage("");
              setCepLookup(false);
              setCepPermitido(true);
            }
            setValues((current) => ({ ...current, [name]: event.target.value }));
          }}
          required={name === "nomeRazao" || name === "limiteCredito"}
        />
      </label>
    );
  }

  return (
    <form action={salvarCliente} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <input type="hidden" name="id" value={values.id} />
      <label className="form-label">Tipo de pessoa
        <select className="form-input" name="tipoPessoa" value={values.tipoPessoa} onChange={(e) => {
          setMessage("");
          setLookup("");
          const tipoPessoa = e.target.value === "PJ" ? "PJ" : "PF";
          setValues((v) => ({ ...v, tipoPessoa, inscricaoEstadual: tipoPessoa === "PJ" ? v.inscricaoEstadual : "" }));
        }}>
          <option value="PF">Pessoa física</option><option value="PJ">Pessoa jurídica</option>
        </select>
      </label>
      {values.tipoPessoa === "PJ" ? (
        <div className="grid gap-4 md:col-span-2 md:grid-cols-2 xl:col-span-3 xl:grid-cols-3">
          <div className="flex min-w-0 items-end gap-2">
            <div className="min-w-0 flex-1">{field("documento", "CNPJ")}</div>
            <button className="secondary-button shrink-0" type="button" disabled={cnpj.length !== 14 || Boolean(lookup)} onClick={() => setAttempt((value) => value + 1)}>
              Consultar CNPJ
            </button>
          </div>
          {field("inscricaoEstadual", "Inscrição estadual")}
          {field("nomeRazao", "Razão social")}
        </div>
      ) : <>
        {field("documento", "CPF")}
        {field("nomeRazao", "Nome")}
        <input type="hidden" name="inscricaoEstadual" value="" />
      </>}
      {values.tipoPessoa === "PJ" && (
        <p className="text-sm text-slate-500 md:col-span-2 xl:col-span-3" role="status">
          {lookup || message || "Ao informar 14 dígitos, os dados serão consultados na BrasilAPI."}
        </p>
      )}
      {field("telefone", "Telefone")}
      {field("whatsapp", "WhatsApp")}
      {field("email", "E-mail", "email")}
      <div className="flex min-w-0 items-end gap-2">
        <div className="min-w-0 flex-1">{field("cep", "CEP")}</div>
        <button className="secondary-button shrink-0" type="button" disabled={cep.length !== 8 || cepLookup} onClick={() => { setCepPermitido(true); setCepAttempt((value) => value + 1); }}>
          Consultar CEP
        </button>
      </div>
      <p className="text-sm text-slate-500 md:col-span-2 xl:col-span-3" role="status">
        {cepLookup ? "Consultando CEP..." : cepMessage || "Ao informar 8 dígitos, o CEP será consultado na BrasilAPI."}
      </p>
      {field("logradouro", "Logradouro")}
      {field("numero", "Número")}
      {field("complemento", "Complemento")}
      {field("bairro", "Bairro")}
      {field("cidade", "Cidade")}
      {field("uf", "UF")}
      {field("limiteCredito", "Limite de crédito (R$)")}
      {field("observacoes", "Observações")}
      <label className="flex items-center gap-2 text-sm"><input name="ativo" type="checkbox" checked={values.ativo} onChange={(e) => setValues((v) => ({ ...v, ativo: e.target.checked }))} /> Cliente ativo</label>
      <div className="md:col-span-2 xl:col-span-3"><button className="primary-button" type="submit">Salvar cliente</button></div>
    </form>
  );
}
