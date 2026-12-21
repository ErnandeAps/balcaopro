-- DropForeignKey
ALTER TABLE "pagamentos_financeiros" DROP CONSTRAINT "pagamentos_financeiros_empresa_id_fkey";

-- DropForeignKey
ALTER TABLE "pagamentos_financeiros" DROP CONSTRAINT "pagamentos_financeiros_lancamento_id_fkey";

-- AddForeignKey
ALTER TABLE "pagamentos_financeiros" ADD CONSTRAINT "pagamentos_financeiros_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagamentos_financeiros" ADD CONSTRAINT "pagamentos_financeiros_lancamento_id_fkey" FOREIGN KEY ("lancamento_id") REFERENCES "lancamentos_financeiros"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
