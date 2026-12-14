BEGIN;
SELECT set_config('app.is_super_admin', 'true', true);

ALTER TABLE "empresas" ADD COLUMN "ultimo_codigo_veiculo" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "objetos_atendimento" ADD COLUMN "codigo_veiculo" INTEGER;

WITH numerados AS (
  SELECT "id", row_number() OVER (PARTITION BY "empresa_id" ORDER BY "id")::integer AS codigo
  FROM "objetos_atendimento"
  WHERE "tipo" = 'VEICULO'
)
UPDATE "objetos_atendimento" AS objeto
SET "codigo_veiculo" = numerados.codigo
FROM numerados
WHERE objeto."id" = numerados."id";

UPDATE "empresas" AS empresa
SET "ultimo_codigo_veiculo" = totais.ultimo
FROM (
  SELECT "empresa_id", max("codigo_veiculo") AS ultimo
  FROM "objetos_atendimento"
  WHERE "tipo" = 'VEICULO'
  GROUP BY "empresa_id"
) AS totais
WHERE empresa."id" = totais."empresa_id";

CREATE UNIQUE INDEX "objetos_atendimento_empresa_id_codigo_veiculo_key"
  ON "objetos_atendimento" ("empresa_id", "codigo_veiculo");
ALTER TABLE "objetos_atendimento"
  ADD CONSTRAINT "objetos_veiculo_codigo_check"
  CHECK (("tipo" = 'VEICULO' AND "codigo_veiculo" IS NOT NULL AND "codigo_veiculo" > 0)
      OR ("tipo" <> 'VEICULO' AND "codigo_veiculo" IS NULL));
COMMIT;
