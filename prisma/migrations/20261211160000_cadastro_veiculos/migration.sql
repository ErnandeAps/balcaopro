ALTER TABLE "objetos_atendimento"
  ADD COLUMN "ano_modelo" INTEGER,
  ADD COLUMN "versao" TEXT,
  ADD COLUMN "chassi" TEXT,
  ADD COLUMN "renavam" TEXT,
  ADD COLUMN "combustivel" TEXT,
  ADD COLUMN "motorizacao" TEXT,
  ADD COLUMN "cambio" TEXT;

CREATE UNIQUE INDEX "objetos_veiculos_placa_empresa_key"
  ON "objetos_atendimento" ("empresa_id", (regexp_replace(upper("identificador_principal"), '[^A-Z0-9]', '', 'g')))
  WHERE "tipo" = 'VEICULO';
