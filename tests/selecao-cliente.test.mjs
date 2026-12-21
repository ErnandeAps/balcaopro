import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../src/app/dashboard/ordens/cadastro/selecao-cliente.tsx", import.meta.url), "utf8");
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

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

function createView(clienteInicial = "", editavel = true) {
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
  const clientes = [
    { id: "1", nomeRazao: "Ana", documento: "12345678901", ativo: true },
    { id: "2", nomeRazao: "Empresa", documento: "12.345.678/0001-90", ativo: true },
    { id: "3", nomeRazao: "Sem documento", documento: null, ativo: true },
  ];
  return () => { cursor = 0; return mod.exports.SelecaoCliente({ clientes, clienteInicial, editavel }); };
}

const select = (tree) => find(tree, (element) => element.type === "select");
const input = (tree) => find(tree, (element) => element.type === "input");
const option = (tree, id) => find(tree, (element) => element.type === "option" && element.props.value === id);
const change = (element, value) => element.props.onChange({ target: { value } });

test("busca por parte do documento, seleciona correspondência exata e evita seleção anterior incorreta", () => {
  const render = createView("1");
  let tree = render();
  assert.equal(input(tree).props.value, "12345678901");
  change(input(tree), "0001");
  tree = render();
  assert.equal(select(tree).props.value, "");
  assert.ok(option(tree, "2"));
  assert.equal(option(tree, "1"), undefined);
  change(input(tree), "12.345.678/0001-90");
  tree = render();
  assert.equal(select(tree).props.value, "2");
  change(input(tree), "999");
  tree = render();
  assert.equal(select(tree).props.value, "");
  assert.ok(find(tree, (element) => element.props?.children === "Nenhum cliente encontrado."));
  change(input(tree), "");
  tree = render();
  assert.ok(option(tree, "1"));
  assert.ok(option(tree, "3"));
});

test("seleção manual atualiza documento, inclusive cliente sem documento", () => {
  const render = createView();
  let tree = render();
  change(input(tree), "345");
  tree = render();
  change(select(tree), "1");
  tree = render();
  assert.equal(input(tree).props.value, "12345678901");
  assert.ok(option(tree, "3"));
  change(select(tree), "3");
  tree = render();
  assert.equal(input(tree).props.value, "");
  assert.equal(select(tree).props.value, "3");
});

test("ordem somente para consulta mostra documento e não permite alterações", () => {
  const tree = createView("2", false)();
  assert.equal(select(tree).props.disabled, true);
  assert.equal(input(tree).props.disabled, true);
  assert.equal(input(tree).props.value, "12.345.678/0001-90");
});
