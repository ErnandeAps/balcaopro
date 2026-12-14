BEGIN;

ALTER TABLE "ordens_servico"
  ADD COLUMN "patrimonio" TEXT,
  ADD COLUMN "nf_cliente" TEXT,
  ADD COLUMN "nf_remessa" TEXT,
  ADD COLUMN "nf_retorno" TEXT,
  ADD COLUMN "nf_servico" TEXT,
  ADD COLUMN "numero_fatura" TEXT;

COMMIT;
