BEGIN;
SELECT set_config('app.is_super_admin', 'true', true);

ALTER TABLE "empresas" ADD COLUMN "ultimo_numero_os" INTEGER NOT NULL DEFAULT 0;
UPDATE "empresas" AS empresa SET "ultimo_numero_os" = totais.ultimo
FROM (SELECT "empresa_id", max("numero_sequencial") AS ultimo FROM "ordens_servico" GROUP BY "empresa_id") AS totais
WHERE empresa."id" = totais."empresa_id";

ALTER TABLE "os_itens" ADD COLUMN "garantia_dias" INTEGER;
UPDATE "os_itens" AS item SET "garantia_dias" = servico."garantia_dias"
FROM "servicos_catalogo" AS servico
WHERE item."servico_id" = servico."id" AND item."tipo" = 'SERVICO';
ALTER TABLE "lancamentos_financeiros" ADD COLUMN "origem_os_automatica" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "lancamentos_os_automatico_key" ON "lancamentos_financeiros" ("empresa_id", "os_id")
  WHERE "origem_os_automatica" = true;
ALTER TABLE "lancamentos_financeiros" ADD CONSTRAINT "lancamentos_os_automatico_check"
  CHECK (NOT "origem_os_automatica" OR ("os_id" IS NOT NULL AND "tipo" = 'RECEBER'));
COMMIT;
