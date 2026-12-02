CREATE TABLE "orders" (
	"id" serial PRIMARY KEY,
	"table_number" integer NOT NULL,
	"name" text NOT NULL,
	"items" jsonb NOT NULL,
	"note" text,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "orders_created_idx" ON "orders" ("created_at");