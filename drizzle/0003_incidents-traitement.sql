ALTER TABLE "incidents" ADD COLUMN "note_traitement" text;--> statement-breakpoint
ALTER TABLE "incidents" ADD COLUMN "traite_par" uuid;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_traite_par_utilisateurs_id_fk" FOREIGN KEY ("traite_par") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_indemnisation_coherente" CHECK (("incidents"."statut" = 'indemnise') = ("incidents"."montant_indemnisation" IS NOT NULL) AND coalesce("incidents"."montant_indemnisation", 1) > 0);--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_cloture_coherente" CHECK (("incidents"."statut" IN ('resolu', 'indemnise')) = ("incidents"."resolu_le" IS NOT NULL));