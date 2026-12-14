BEGIN;
SELECT set_config('app.is_super_admin', 'true', true);
ALTER TABLE "clientes" ADD COLUMN "ativo" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "objetos_atendimento" DROP CONSTRAINT "objetos_atendimento_cliente_id_fkey",
  ADD CONSTRAINT "objetos_atendimento_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendas_balcao" DROP CONSTRAINT "vendas_balcao_cliente_id_fkey",
  ADD CONSTRAINT "vendas_balcao_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lancamentos_financeiros" DROP CONSTRAINT "lancamentos_financeiros_cliente_id_fkey",
  ADD CONSTRAINT "lancamentos_financeiros_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orcamento_itens" DROP CONSTRAINT "orcamento_itens_servico_id_fkey",
  ADD CONSTRAINT "orcamento_itens_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos_catalogo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orcamento_itens" DROP CONSTRAINT "orcamento_itens_peca_id_fkey",
  ADD CONSTRAINT "orcamento_itens_peca_id_fkey" FOREIGN KEY ("peca_id") REFERENCES "pecas_produtos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "os_itens" DROP CONSTRAINT "os_itens_servico_id_fkey",
  ADD CONSTRAINT "os_itens_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos_catalogo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "os_itens" DROP CONSTRAINT "os_itens_peca_id_fkey",
  ADD CONSTRAINT "os_itens_peca_id_fkey" FOREIGN KEY ("peca_id") REFERENCES "pecas_produtos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "pagamentos_financeiros" (
  "id" UUID NOT NULL,
  "empresa_id" UUID NOT NULL,
  "lancamento_id" UUID NOT NULL,
  "valor" DECIMAL(10,2) NOT NULL,
  "data_pagamento" DATE NOT NULL,
  "forma_pagamento" TEXT,
  CONSTRAINT "pagamentos_financeiros_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "pagamentos_financeiros_valor_check" CHECK ("valor" > 0),
  CONSTRAINT "pagamentos_financeiros_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE,
  CONSTRAINT "pagamentos_financeiros_lancamento_id_fkey" FOREIGN KEY ("lancamento_id") REFERENCES "lancamentos_financeiros"("id") ON DELETE RESTRICT
);

CREATE INDEX "pagamentos_financeiros_empresa_id_data_pagamento_idx" ON "pagamentos_financeiros"("empresa_id", "data_pagamento");
CREATE INDEX "pagamentos_financeiros_empresa_id_lancamento_id_idx" ON "pagamentos_financeiros"("empresa_id", "lancamento_id");

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "lancamentos_financeiros"
             WHERE "status" = 'PAGO' AND ("data_pagamento" IS NULL OR "valor" <= 0)) THEN
    RAISE EXCEPTION 'Lançamentos pagos sem data de pagamento ou valor positivo precisam ser corrigidos antes da migração';
  END IF;
END $$;

INSERT INTO "pagamentos_financeiros" ("id", "empresa_id", "lancamento_id", "valor", "data_pagamento", "forma_pagamento")
SELECT gen_random_uuid(), "empresa_id", "id", "valor", "data_pagamento", "forma_pagamento"
FROM "lancamentos_financeiros"
WHERE "status" = 'PAGO' AND "data_pagamento" IS NOT NULL AND "valor" > 0;

ALTER TABLE "pagamentos_financeiros" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pagamentos_financeiros" FORCE ROW LEVEL SECURITY;
CREATE POLICY "pagamentos_tenant_isolation" ON "pagamentos_financeiros"
  USING (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid)
  WITH CHECK (current_setting('app.is_super_admin', true) = 'true'
    OR "empresa_id" = NULLIF(current_setting('app.current_empresa_id', true), '')::uuid);
COMMIT;
