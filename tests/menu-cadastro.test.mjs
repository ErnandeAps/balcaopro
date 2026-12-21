import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
import * as perfis from "../src/lib/perfis-acesso.ts";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("../src/app/dashboard/layout.tsx", import.meta.url), "utf8");
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function findAll(node, predicate) {
  if (Array.isArray(node)) return node.flatMap((item) => findAll(item, predicate));
  if (!node || typeof node !== "object") return [];
  return [...(predicate(node) ? [node] : []), ...findAll(node.props?.children, predicate)];
}

async function render(segmento, perfil = "ADMIN_EMPRESA") {
  const mod = { exports: {} };
  const empresa = { id: "empresa", nomeFantasia: "Empresa", segmento };
  const mocks = {
    "next/link": { __esModule: true, default: function Link() {} },
    "next/headers": { cookies: async () => ({ get: () => undefined }) },
    "next/navigation": { redirect: () => { throw new Error("Redirecionamento inesperado"); } },
    "@/auth": { auth: async () => ({ user: { id: "usuario" } }), signOut: () => {} },
    "@/app/dashboard/actions": { switchEmpresa: () => {} },
    "@/lib/acesso-empresa": { acessoEmpresaBloqueado: () => false },
    "@/lib/perfis-acesso": perfis,
    "@/lib/prisma": { prisma: { cartaoGlobal: { findUniqueOrThrow: async () => ({ titulo: "BP", descricao: "Descrição", destino: "/dashboard", textoLink: "Resumo" }) } } },
    "@/lib/tenant": { getUserEmpresas: async () => [{ empresa, perfil }], TenantAccessError: class extends Error {} },
  };
  vm.runInNewContext(code, {
    module: mod, exports: mod.exports,
    require: (name) => Object.hasOwn(mocks, name) ? mocks[name] : require(name),
  });

  return mod.exports.default({ children: null });
}

test("menu respeita separação de financeiro e operacional", async () => {
  const financeiro = await render("ASSISTENCIA_TECNICA", "FINANCEIRO");
  assert.ok(findAll(financeiro, (element) => element.props?.href === "/dashboard/financeiro").length);
  assert.equal(findAll(financeiro, (element) => element.props?.href === "/dashboard/ordens").length, 0);
  assert.equal(findAll(financeiro, (element) => element.props?.href === "/dashboard/clientes").length, 0);
  assert.equal(findAll(financeiro, (element) => element.props?.href === "/dashboard/usuarios").length, 0);
  const atendimento = await render("ASSISTENCIA_TECNICA", "ATENDENTE_BALCAO");
  assert.ok(findAll(atendimento, (element) => element.props?.href === "/dashboard/ordens").length);
  assert.equal(findAll(atendimento, (element) => element.props?.href === "/dashboard/financeiro").length, 0);
  assert.equal(findAll(atendimento, (element) => element.props?.href === "/dashboard/usuarios").length, 0);
});

test("Cadastro agrupa os links em menus expansíveis no desktop e no celular", async () => {
  const tree = await render("ASSISTENCIA_TECNICA");
  const groups = findAll(tree, (element) => element.type === "details");
  assert.equal(groups.length, 2);
  for (const group of groups) {
    assert.ok(findAll(group, (element) => element.type === "summary").length);
    const links = findAll(group, (element) => typeof element.props?.href === "string").map((element) => element.props.href);
    assert.deepEqual([...links], ["/dashboard/equipamentos", "/dashboard/servicos", "/dashboard/pecas", "/dashboard/estabelecimento", "/dashboard/usuarios"]);
  }
});

test("autopeças mantém somente os cadastros disponíveis e os demais links", async () => {
  const tree = await render("AUTO_PECAS_OFICINA");
  const groups = findAll(tree, (element) => element.type === "details");
  for (const group of groups) {
    const links = findAll(group, (element) => typeof element.props?.href === "string").map((element) => element.props.href);
    assert.deepEqual([...links], ["/dashboard/servicos", "/dashboard/pecas", "/dashboard/estabelecimento", "/dashboard/usuarios"]);
  }
  assert.ok(findAll(tree, (element) => element.props?.href === "/dashboard/veiculos").length);
  assert.ok(findAll(tree, (element) => element.props?.href === "/dashboard/financeiro").length);
});
