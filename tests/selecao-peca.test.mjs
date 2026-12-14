import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../src/app/dashboard/ordens/cadastro/selecao-peca.tsx", import.meta.url), "utf8");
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

test("selecionar outra peça atualiza o valor, permite edição e limpa valor obsoleto", () => {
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
  const pecas = [
    { id: "1", nome: "Fonte", codigoSku: "1", codigoFabricante: null, preco: "R$ 10,50", precoUnitario: "10.50", estoque: "1" },
    { id: "2", nome: "Teclado", codigoSku: "2", codigoFabricante: null, preco: "R$ 0,00", precoUnitario: "0.00", estoque: "0" },
  ];
  const render = () => { cursor = 0; return mod.exports.SelecaoPeca({ pecas }); };
  const named = (tree, name) => find(tree, (element) => element.props?.name === name);
  let tree = render();
  assert.equal(find(tree, (element) => element.type === "input" && element.props.type === "search"), undefined);
  assert.equal(find(tree, (element) => element.type === "option" && element.props.value === "2")?.props.children[0], "Teclado");
  named(tree, "catalogoId").props.onChange({ target: { value: "1" } });
  tree = render();
  assert.equal(named(tree, "valorUnitario").props.value, "10.50");
  named(tree, "valorUnitario").props.onChange({ target: { value: "9,99" } });
  tree = render();
  assert.equal(named(tree, "valorUnitario").props.value, "9,99");
  named(tree, "catalogoId").props.onChange({ target: { value: "2" } });
  tree = render();
  assert.equal(named(tree, "valorUnitario").props.value, "0.00");
});
