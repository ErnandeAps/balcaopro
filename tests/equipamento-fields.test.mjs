import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../src/app/dashboard/ordens/cadastro/equipamento-fields.tsx", import.meta.url), "utf8");
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function loadTypeScript(path, imports = {}) {
  const moduleSource = readFileSync(new URL(path, import.meta.url), "utf8");
  const moduleCode = ts.transpileModule(moduleSource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(moduleCode, {
    module: mod,
    exports: mod.exports,
    require: (name) => Object.hasOwn(imports, name) ? imports[name] : require(name),
  });
  return mod.exports;
}

function find(node, predicate) {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = find(item, predicate);
      if (found) return found;
    }
    return undefined;
  }
  if (!node || typeof node !== "object") return undefined;
  if (predicate(node)) return node;
  return find(node.props?.children, predicate);
}

test("permite editar a série salva mantendo o vínculo da OS ao equipamento original", () => {
  const state = [];
  let cursor = 0;
  const react = { useState(initial) {
    const index = cursor++;
    if (!(index in state)) state[index] = initial;
    return [state[index], (value) => { state[index] = value; }];
  } };
  const mod = { exports: {} };
  vm.runInNewContext(code, {
    module: mod,
    exports: mod.exports,
    require: (name) => name === "react" ? react : require(name),
  });
  const props = {
    modelos: [{ id: "modelo", descricao: "Impressora", marca: "Marca", modelo: "Modelo" }],
    veiculos: [],
    objetoInicial: {
      id: "objeto", tipo: "EQUIPAMENTO", identificadorPrincipal: "SERIE-123",
      marca: "Marca", modelo: "Modelo", descricao: "Impressora",
    },
    misto: false,
    editavel: true,
  };
  const render = () => {
    cursor = 0;
    return mod.exports.EquipamentoFields(props);
  };
  let tree = render();
  const serie = find(tree, (element) => element.props?.name === "equipamentoSerie");
  assert.equal(serie.props.value, "SERIE-123");
  assert.equal(serie.props.readOnly, undefined);
  assert.equal(find(tree, (element) => element.props?.name === "objetoId").props.value, "objeto");
  assert.equal(find(tree, (element) => element.props?.name === "equipamentoMarca").props.value, "");
  assert.equal(find(tree, (element) => element.props?.name === "equipamentoModelo").props.value, "");

  serie.props.onChange({ target: { value: "SERIE-456" } });
  tree = render();
  assert.equal(find(tree, (element) => element.props?.name === "equipamentoSerie").props.value, "SERIE-456");
  assert.equal(find(tree, (element) => element.props?.name === "objetoId").props.value, "objeto");

  find(tree, (element) => element.type === "select" && element.props.name === "equipamentoCatalogoId")
    .props.onChange({ target: { value: "modelo" } });
  tree = render();
  assert.equal(find(tree, (element) => element.props?.name === "objetoId").props.value, "");
  assert.equal(find(tree, (element) => element.props?.name === "equipamentoSerie").props.value, "");
});

test("filtra modelos por qualquer parte da descrição, modelo ou marca sem perder a seleção", () => {
  const state = [];
  let cursor = 0;
  const react = { useState(initial) {
    const index = cursor++;
    if (!(index in state)) state[index] = initial;
    return [state[index], (value) => { state[index] = value; }];
  } };
  const mod = { exports: {} };
  vm.runInNewContext(code, {
    module: mod, exports: mod.exports,
    require: (name) => name === "react" ? react : require(name),
  });
  const props = {
    modelos: [
      { id: "1", descricao: "Impressora térmica", modelo: "OS-2140", marca: "Argox" },
      { id: "2", descricao: "Notebook", modelo: "ABC", marca: "Outra" },
    ],
    veiculos: [], objetoInicial: null, misto: false, editavel: true,
  };
  const render = () => { cursor = 0; return mod.exports.EquipamentoFields(props); };
  const input = (tree) => find(tree, (element) => element.type === "input" && element.props.type === "search");
  const select = (tree) => find(tree, (element) => element.type === "select" && element.props.name === "equipamentoCatalogoId");
  const option = (tree, id) => find(tree, (element) => element.type === "option" && element.props.value === id);
  for (const termo of ["pressora term", "214", "RGO"]) {
    let tree = render();
    input(tree).props.onChange({ target: { value: termo } });
    tree = render();
    assert.ok(option(tree, "1"), termo);
    assert.equal(option(tree, "2"), undefined, termo);
  }
  let tree = render();
  select(tree).props.onChange({ target: { value: "1" } });
  tree = render();
  input(tree).props.onChange({ target: { value: "notebook" } });
  tree = render();
  assert.equal(select(tree).props.value, "1");
  assert.ok(option(tree, "1"));
  assert.ok(option(tree, "2"));
  select(tree).props.onChange({ target: { value: "2" } });
  tree = render();
  assert.equal(select(tree).props.value, "2");
  assert.equal(find(tree, (element) => element.type === "input" && element.props.readOnly)?.props.value, "Outra");
});

test("valida os campos enviados ao atualizar a série de equipamento existente", () => {
  const formats = loadTypeScript("../src/lib/formats.ts");
  const { ordemSchema } = loadTypeScript("../src/lib/ordem-validacao.ts", { "@/lib/formats": formats });
  const result = ordemSchema.safeParse({
    id: "00000000-0000-4000-8000-000000000001",
    clienteId: "00000000-0000-4000-8000-000000000002",
    objetoId: "00000000-0000-4000-8000-000000000003",
    tecnicoId: "",
    defeitoRelatado: "Falha no equipamento",
    laudoTecnico: "",
    dataPrevisao: "",
    quilometragemEntrada: "",
    estado: "",
    combustivel: "",
    avarias: "",
    acessorios: "",
    desconto: "0.00",
    equipamentoSerie: "SERIE-ATUALIZADA",
    equipamentoCatalogoId: "",
    equipamentoMarca: "",
    equipamentoModelo: "",
  });
  assert.equal(result.success, true);
});
