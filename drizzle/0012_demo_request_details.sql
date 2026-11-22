-- Book a demo: capture company size and the organization's objective. Additive and nullable,
-- so existing demo requests and the currently deployed code are unaffected.
ALTER TABLE demo_requests ADD COLUMN company_size varchar(40);
--> statement-breakpoint
ALTER TABLE demo_requests ADD COLUMN objective varchar(120);
