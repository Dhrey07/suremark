-- Manual rollback for 0012. Then delete its row from drizzle.__drizzle_migrations.
ALTER TABLE demo_requests DROP COLUMN IF EXISTS objective;
ALTER TABLE demo_requests DROP COLUMN IF EXISTS company_size;
