import { test } from "node:test";
import assert from "node:assert/strict";
import { veiculoSchema } from "../src/lib/veiculo.ts";

const dados = {
  id: "", clienteId: "00000000-0000-4000-8000-000000000001",
  placa: "abc-1234", marca: "", modelo: "", versao: "", anoFabricacao: "",
  anoModelo: "", cor: "", chassi: "", renavam: "", combustivel: "",
  motorizacao: "", cambio: "", quilometragemHorimetro: "", acessoriosPadrao: "", observacoes: "",
};

test("aceita e normaliza placas brasileiras antigas e Mercosul", () => {
  assert.equal(veiculoSchema.parse(dados).placa, "ABC1234");
  assert.equal(veiculoSchema.parse({ ...dados, placa: "abc1d23" }).placa, "ABC1D23");
  for (const placa of ["", "AB12345", "ABC12D4", "ABC_1234", "ABC12345"]) {
    assert.equal(veiculoSchema.safeParse({ ...dados, placa }).success, false, placa);
  }
});

test("valida os campos numéricos opcionais sem converter vazio em zero", () => {
  const result = veiculoSchema.parse({ ...dados, anoFabricacao: "2020", anoModelo: "2021", quilometragemHorimetro: "0", renavam: "00123456789" });
  assert.equal(result.anoFabricacao, 2020);
  assert.equal(result.anoModelo, 2021);
  assert.equal(result.quilometragemHorimetro, 0);
  assert.equal(result.renavam, "00123456789");
  assert.equal(veiculoSchema.parse(dados).anoFabricacao, null);
  for (const patch of [{ anoModelo: "2101" }, { quilometragemHorimetro: "-1" }, { renavam: "123" }]) {
    assert.equal(veiculoSchema.safeParse({ ...dados, ...patch }).success, false);
  }
});
