"use client";

import { useEffect, useState } from "react";

type Opcao = { codigo: string; nome: string };
type Tipo = "carros" | "motos" | "caminhoes";

const acessorios = ["Ar-condicionado", "Direção hidráulica", "Direção elétrica", "Vidros elétricos", "Travas elétricas", "Alarme", "Som", "Rodas de liga leve", "Airbag", "ABS"];
const combustiveis = ["Gasolina", "Etanol", "Flex", "Diesel", "GNV", "Elétrico", "Híbrido"];
const cambios = ["Manual", "Automático", "Automatizado", "CVT"];

async function consultar(tipo: Tipo, marca: string | undefined, signal: AbortSignal): Promise<Opcao[]> {
  const response = await fetch("/api/fipe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tipo, ...(marca ? { marca } : {}) }),
    signal,
  });
  const result: unknown = await response.json();
  if (!response.ok) {
    throw new Error(result && typeof result === "object" && "erro" in result ? String(result.erro) : "Não foi possível consultar a FIPE.");
  }
  if (!Array.isArray(result) || !result.every((item) => item && typeof item.codigo === "string" && typeof item.nome === "string")) {
    throw new Error("Resposta inválida do catálogo FIPE.");
  }
  return result;
}

export function VeiculoOpcoes({ initial, versoes }: {
  initial: {
    marca: string; modelo: string; versao: string; combustivel: string; cambio: string;
    anoFabricacao: number | null; anoModelo: number | null; acessorios: string;
  };
  versoes: string[];
}) {
  const [tipo, setTipo] = useState<Tipo>("carros");
  const [marca, setMarca] = useState(initial.marca);
  const [modelo, setModelo] = useState(initial.modelo);
  const [marcas, setMarcas] = useState<Opcao[]>([]);
  const [modelos, setModelos] = useState<Opcao[]>([]);
  const [message, setMessage] = useState("");
  const [selecionados, setSelecionados] = useState(() => initial.acessorios.split(",").map((v) => v.trim()).filter((v) => acessorios.includes(v)));
  const [outros, setOutros] = useState(() => initial.acessorios.split(",").map((v) => v.trim()).filter((v) => v && !acessorios.includes(v)).join(", "));
  const [erroAcessorios, setErroAcessorios] = useState("");
  const marcaId = marcas.find((item) => item.nome === marca)?.codigo;
  const anos = Array.from({ length: 2100 - 1886 + 1 }, (_, index) => 2100 - index);
  const limiteOutros = Math.max(0, 500 - selecionados.join(", ").length - (selecionados.length ? 2 : 0));

  useEffect(() => {
    const controller = new AbortController();
    consultar(tipo, undefined, controller.signal).then((result) => {
      if (!controller.signal.aborted) { setMarcas(result); setMessage(""); }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        console.error(error);
        setMessage(error instanceof Error ? error.message : "Catálogo FIPE indisponível. Informe os dados manualmente.");
      }
    });
    return () => controller.abort();
  }, [tipo]);

  useEffect(() => {
    if (!marcaId) return;
    const controller = new AbortController();
    consultar(tipo, marcaId, controller.signal).then((result) => {
      if (!controller.signal.aborted) { setModelos(result); setMessage(""); }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        console.error(error);
        setMessage(error instanceof Error ? error.message : "Modelos FIPE indisponíveis. Informe os dados manualmente.");
      }
    });
    return () => controller.abort();
  }, [tipo, marcaId]);

  return <>
    <label className="form-label">Tipo para consulta FIPE
      <select className="form-input" value={tipo} onChange={(event) => {
        const value = event.target.value;
        if (value === "carros" || value === "motos" || value === "caminhoes") setTipo(value);
        setMarcas([]); setModelos([]);
      }}>
        <option value="carros">Carros</option><option value="motos">Motos</option><option value="caminhoes">Caminhões</option>
      </select>
    </label>
    <label className="form-label">Marca
      <input className="form-input" name="marca" list="marcas-fipe" maxLength={100} value={marca} onChange={(event) => {
        setMarca(event.target.value); setModelos([]);
      }} />
      <datalist id="marcas-fipe">{marcas.map((item) => <option key={item.codigo} value={item.nome} />)}</datalist>
    </label>
    <label className="form-label">Modelo
      <input className="form-input" name="modelo" list="modelos-fipe" maxLength={120} value={modelo} onChange={(event) => setModelo(event.target.value)} />
      <datalist id="modelos-fipe">{modelos.map((item) => <option key={item.codigo} value={item.nome} />)}</datalist>
    </label>
    <p className="text-sm text-slate-500 md:col-span-2 xl:col-span-3" role="status">
      {message || "Selecione uma marca e um modelo da FIPE ou digite outra opção. O nome FIPE pode incluir a versão."}
    </p>
    <label className="form-label">Versão
      <input className="form-input" name="versao" list="versoes-cadastradas" defaultValue={initial.versao} maxLength={120} />
      <datalist id="versoes-cadastradas">{Array.from(new Set([...versoes, ...modelos.map((item) => item.nome)])).map((value) => <option key={value} value={value} />)}</datalist>
    </label>
    <label className="form-label">Combustível
      <input className="form-input" name="combustivel" list="combustiveis" defaultValue={initial.combustivel} maxLength={60} />
      <datalist id="combustiveis">{combustiveis.map((value) => <option key={value} value={value} />)}</datalist>
    </label>
    <label className="form-label">Câmbio
      <input className="form-input" name="cambio" list="cambios" defaultValue={initial.cambio} maxLength={60} />
      <datalist id="cambios">{cambios.map((value) => <option key={value} value={value} />)}</datalist>
    </label>
    {([["anoFabricacao", "Ano de fabricação", initial.anoFabricacao], ["anoModelo", "Ano do modelo", initial.anoModelo]] as const).map(([name, label, value]) => (
      <label className="form-label" key={name}>{label}
        <select className="form-input" name={name} defaultValue={value ?? ""}>
          <option value="">Selecione</option>{anos.map((ano) => <option key={ano} value={ano}>{ano}</option>)}
        </select>
      </label>
    ))}
    <fieldset className="md:col-span-2 xl:col-span-3">
      <legend className="mb-2 text-sm font-medium text-slate-700">Acessórios</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {acessorios.map((item) => <label className="flex items-center gap-2 text-sm" key={item}>
          <input type="checkbox" checked={selecionados.includes(item)} onChange={(event) => {
            const checked = event.target.checked;
            const next = checked ? [...selecionados, item] : selecionados.filter((value) => value !== item);
            if ([...next, outros.trim()].filter(Boolean).join(", ").length > 500) {
              setErroAcessorios("Os acessórios devem ter no máximo 500 caracteres.");
              return;
            }
            setErroAcessorios("");
            setSelecionados(next);
          }} />{item}
        </label>)}
      </div>
      <label className="form-label mt-3">Outros acessórios (separados por vírgula)
        <input className="form-input" maxLength={limiteOutros} value={outros} onChange={(event) => { setOutros(event.target.value); setErroAcessorios(""); }} />
      </label>
      <input type="hidden" name="acessoriosPadrao" value={[...selecionados, outros.trim()].filter(Boolean).join(", ")} />
      {erroAcessorios && <p role="alert" className="mt-1 text-sm text-rose-700">{erroAcessorios}</p>}
    </fieldset>
  </>;
}
