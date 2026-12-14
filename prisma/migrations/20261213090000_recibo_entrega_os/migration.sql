BEGIN;
SELECT set_config('app.is_super_admin', 'true', true);

ALTER TABLE "ordens_servico" ADD COLUMN "data_entrega" TIMESTAMP(3);

COMMIT;
