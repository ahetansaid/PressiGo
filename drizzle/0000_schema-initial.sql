CREATE TYPE "public"."categorie_depense" AS ENUM('consommables', 'energie', 'maintenance', 'autre');--> statement-breakpoint
CREATE TYPE "public"."etape" AS ENUM('etiquetage', 'lavage', 'tri', 'repassage', 'rangement');--> statement-breakpoint
CREATE TYPE "public"."mode_paiement" AS ENUM('especes', 'mobile_money', 'autre');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('admin', 'partenaire', 'blanchisseur', 'gestionnaire');--> statement-breakpoint
CREATE TYPE "public"."statut_commande" AS ENUM('transmise', 'en_traitement', 'prete', 'remise_partenaire', 'cloturee', 'annulee');--> statement-breakpoint
CREATE TYPE "public"."statut_incident" AS ENUM('declare', 'en_traitement', 'resolu', 'indemnise');--> statement-breakpoint
CREATE TYPE "public"."statut_paiement" AS ENUM('declare', 'confirme', 'rejete');--> statement-breakpoint
CREATE TYPE "public"."type_controle" AS ENUM('reception', 'remise');--> statement-breakpoint
CREATE TYPE "public"."type_incident" AS ENUM('endommage', 'tache', 'perdu', 'ecart');--> statement-breakpoint
CREATE TYPE "public"."verdict" AS ENUM('conforme', 'ecart');--> statement-breakpoint
CREATE TABLE "articles_catalogue" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pressing_id" uuid NOT NULL,
	"code" text NOT NULL,
	"nom" text NOT NULL,
	"prix_client" integer NOT NULL,
	"prix_pressing" integer NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"modifie_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "catalogue_prix_positifs" CHECK ("articles_catalogue"."prix_client" >= 0 AND "articles_catalogue"."prix_pressing" >= 0)
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pressing_id" uuid NOT NULL,
	"partenaire_id" uuid NOT NULL,
	"nom" text NOT NULL,
	"telephone" text NOT NULL,
	"quartier" text,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "commandes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pressing_id" uuid NOT NULL,
	"numero" text NOT NULL,
	"partenaire_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"statut" "statut_commande" DEFAULT 'transmise' NOT NULL,
	"etape" "etape",
	"date_promise" date NOT NULL,
	"observations" text,
	"montant_client" integer NOT NULL,
	"montant_pressing" integer NOT NULL,
	"ajustement_client" integer DEFAULT 0 NOT NULL,
	"motif_ajustement" text,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"recue_le" timestamp with time zone,
	"prete_le" timestamp with time zone,
	"remise_partenaire_le" timestamp with time zone,
	"cloturee_le" timestamp with time zone,
	CONSTRAINT "commandes_montants_positifs" CHECK ("commandes"."montant_client" >= 0 AND "commandes"."montant_pressing" >= 0),
	CONSTRAINT "commandes_etape_coherente" CHECK (("commandes"."statut" = 'en_traitement') = ("commandes"."etape" IS NOT NULL)),
	CONSTRAINT "commandes_motif_si_ajustement" CHECK ("commandes"."ajustement_client" = 0 OR "commandes"."motif_ajustement" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "comptes_auth" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "controle_pieces" (
	"controle_id" uuid NOT NULL,
	"piece_id" uuid NOT NULL,
	"verdict" "verdict" NOT NULL,
	"commentaire" text,
	CONSTRAINT "controle_pieces_controle_id_piece_id_pk" PRIMARY KEY("controle_id","piece_id"),
	CONSTRAINT "ecart_commente" CHECK ("controle_pieces"."verdict" = 'conforme' OR "controle_pieces"."commentaire" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "controles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pressing_id" uuid NOT NULL,
	"commande_id" uuid NOT NULL,
	"type" "type_controle" NOT NULL,
	"effectue_par" uuid NOT NULL,
	"confirme_par" uuid,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"confirme_le" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "depenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pressing_id" uuid NOT NULL,
	"categorie" "categorie_depense" NOT NULL,
	"libelle" text NOT NULL,
	"montant" integer NOT NULL,
	"date_depense" date NOT NULL,
	"saisi_par" uuid NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "depenses_montant_positif" CHECK ("depenses"."montant" > 0)
);
--> statement-breakpoint
CREATE TABLE "evenements_commande" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"pressing_id" uuid NOT NULL,
	"commande_id" uuid NOT NULL,
	"auteur_id" uuid NOT NULL,
	"action" text NOT NULL,
	"de_statut" "statut_commande",
	"vers_statut" "statut_commande" NOT NULL,
	"de_etape" "etape",
	"vers_etape" "etape",
	"ecarts" integer DEFAULT 0 NOT NULL,
	"observation" text,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pressing_id" uuid NOT NULL,
	"numero" text NOT NULL,
	"commande_id" uuid NOT NULL,
	"piece_id" uuid,
	"type" "type_incident" NOT NULL,
	"statut_constat" "statut_commande" NOT NULL,
	"etape_constat" "etape",
	"description" text NOT NULL,
	"photo_cle" text,
	"statut" "statut_incident" DEFAULT 'declare' NOT NULL,
	"montant_indemnisation" integer,
	"declare_par" uuid NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"resolu_le" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "journal_audit" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"pressing_id" uuid NOT NULL,
	"auteur_id" uuid,
	"action" text NOT NULL,
	"objet_type" text NOT NULL,
	"objet_id" text,
	"details" jsonb,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lignes_commande" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"commande_id" uuid NOT NULL,
	"article_id" uuid NOT NULL,
	"libelle" text NOT NULL,
	"quantite" integer NOT NULL,
	"prix_client_unitaire" integer NOT NULL,
	"prix_pressing_unitaire" integer NOT NULL,
	"etat_constate" text,
	CONSTRAINT "lignes_quantite_positive" CHECK ("lignes_commande"."quantite" > 0)
);
--> statement-breakpoint
CREATE TABLE "limites_debit" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "limites_debit_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pressing_id" uuid NOT NULL,
	"destinataire_id" uuid NOT NULL,
	"type" text NOT NULL,
	"titre" text NOT NULL,
	"corps" text NOT NULL,
	"lien" text,
	"lue_le" timestamp with time zone,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "paiement_commandes" (
	"paiement_id" uuid NOT NULL,
	"commande_id" uuid NOT NULL,
	"montant_affecte" integer NOT NULL,
	CONSTRAINT "paiement_commandes_paiement_id_commande_id_pk" PRIMARY KEY("paiement_id","commande_id"),
	CONSTRAINT "affectation_positive" CHECK ("paiement_commandes"."montant_affecte" > 0)
);
--> statement-breakpoint
CREATE TABLE "paiements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pressing_id" uuid NOT NULL,
	"partenaire_id" uuid NOT NULL,
	"montant" integer NOT NULL,
	"mode" "mode_paiement" NOT NULL,
	"reference" text,
	"statut" "statut_paiement" DEFAULT 'declare' NOT NULL,
	"declare_par" uuid NOT NULL,
	"declare_le" timestamp with time zone DEFAULT now() NOT NULL,
	"traite_par" uuid,
	"traite_le" timestamp with time zone,
	"motif_rejet" text,
	CONSTRAINT "paiements_montant_positif" CHECK ("paiements"."montant" > 0),
	CONSTRAINT "paiements_traitement_coherent" CHECK (("paiements"."statut" = 'declare') = ("paiements"."traite_par" IS NULL)),
	CONSTRAINT "paiements_motif_si_rejet" CHECK ("paiements"."statut" <> 'rejete' OR "paiements"."motif_rejet" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "pieces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pressing_id" uuid NOT NULL,
	"commande_id" uuid NOT NULL,
	"ligne_id" uuid NOT NULL,
	"etiquette" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pressings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"telephone" text,
	"adresse" text,
	"seuil_solde_partenaire" integer DEFAULT 100000 NOT NULL,
	"delai_etape_bloquee_heures" integer DEFAULT 24 NOT NULL,
	"delai_standard_heures" integer DEFAULT 48 NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" uuid NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "utilisateurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pressing_id" uuid NOT NULL,
	"nom" text NOT NULL,
	"telephone" text NOT NULL,
	"telephone_verifie" boolean DEFAULT false NOT NULL,
	"email" text NOT NULL,
	"email_verifie" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "role" NOT NULL,
	"zone" text,
	"actif" boolean DEFAULT true NOT NULL,
	"cree_le" timestamp with time zone DEFAULT now() NOT NULL,
	"modifie_le" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" uuid PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "articles_catalogue" ADD CONSTRAINT "articles_catalogue_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_partenaire_id_utilisateurs_id_fk" FOREIGN KEY ("partenaire_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_partenaire_id_utilisateurs_id_fk" FOREIGN KEY ("partenaire_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commandes" ADD CONSTRAINT "commandes_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comptes_auth" ADD CONSTRAINT "comptes_auth_user_id_utilisateurs_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."utilisateurs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "controle_pieces" ADD CONSTRAINT "controle_pieces_controle_id_controles_id_fk" FOREIGN KEY ("controle_id") REFERENCES "public"."controles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "controle_pieces" ADD CONSTRAINT "controle_pieces_piece_id_pieces_id_fk" FOREIGN KEY ("piece_id") REFERENCES "public"."pieces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "controles" ADD CONSTRAINT "controles_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "controles" ADD CONSTRAINT "controles_commande_id_commandes_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "controles" ADD CONSTRAINT "controles_effectue_par_utilisateurs_id_fk" FOREIGN KEY ("effectue_par") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "controles" ADD CONSTRAINT "controles_confirme_par_utilisateurs_id_fk" FOREIGN KEY ("confirme_par") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "depenses" ADD CONSTRAINT "depenses_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "depenses" ADD CONSTRAINT "depenses_saisi_par_utilisateurs_id_fk" FOREIGN KEY ("saisi_par") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evenements_commande" ADD CONSTRAINT "evenements_commande_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evenements_commande" ADD CONSTRAINT "evenements_commande_commande_id_commandes_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evenements_commande" ADD CONSTRAINT "evenements_commande_auteur_id_utilisateurs_id_fk" FOREIGN KEY ("auteur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_commande_id_commandes_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_piece_id_pieces_id_fk" FOREIGN KEY ("piece_id") REFERENCES "public"."pieces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_declare_par_utilisateurs_id_fk" FOREIGN KEY ("declare_par") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_audit" ADD CONSTRAINT "journal_audit_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_audit" ADD CONSTRAINT "journal_audit_auteur_id_utilisateurs_id_fk" FOREIGN KEY ("auteur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lignes_commande" ADD CONSTRAINT "lignes_commande_commande_id_commandes_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lignes_commande" ADD CONSTRAINT "lignes_commande_article_id_articles_catalogue_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles_catalogue"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_destinataire_id_utilisateurs_id_fk" FOREIGN KEY ("destinataire_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiement_commandes" ADD CONSTRAINT "paiement_commandes_paiement_id_paiements_id_fk" FOREIGN KEY ("paiement_id") REFERENCES "public"."paiements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiement_commandes" ADD CONSTRAINT "paiement_commandes_commande_id_commandes_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_partenaire_id_utilisateurs_id_fk" FOREIGN KEY ("partenaire_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_declare_par_utilisateurs_id_fk" FOREIGN KEY ("declare_par") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_traite_par_utilisateurs_id_fk" FOREIGN KEY ("traite_par") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pieces" ADD CONSTRAINT "pieces_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pieces" ADD CONSTRAINT "pieces_commande_id_commandes_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pieces" ADD CONSTRAINT "pieces_ligne_id_lignes_commande_id_fk" FOREIGN KEY ("ligne_id") REFERENCES "public"."lignes_commande"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_utilisateurs_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."utilisateurs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "utilisateurs" ADD CONSTRAINT "utilisateurs_pressing_id_pressings_id_fk" FOREIGN KEY ("pressing_id") REFERENCES "public"."pressings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "catalogue_code_par_pressing" ON "articles_catalogue" USING btree ("pressing_id","code");--> statement-breakpoint
CREATE INDEX "clients_partenaire" ON "clients" USING btree ("partenaire_id");--> statement-breakpoint
CREATE UNIQUE INDEX "commandes_numero_par_pressing" ON "commandes" USING btree ("pressing_id","numero");--> statement-breakpoint
CREATE INDEX "commandes_partenaire_statut" ON "commandes" USING btree ("partenaire_id","statut");--> statement-breakpoint
CREATE INDEX "commandes_atelier" ON "commandes" USING btree ("pressing_id","statut","etape");--> statement-breakpoint
CREATE INDEX "comptes_auth_utilisateur" ON "comptes_auth" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "controles_un_par_type" ON "controles" USING btree ("commande_id","type");--> statement-breakpoint
CREATE INDEX "depenses_periode" ON "depenses" USING btree ("pressing_id","date_depense");--> statement-breakpoint
CREATE INDEX "evenements_commande_chrono" ON "evenements_commande" USING btree ("commande_id","cree_le");--> statement-breakpoint
CREATE UNIQUE INDEX "incidents_numero_par_pressing" ON "incidents" USING btree ("pressing_id","numero");--> statement-breakpoint
CREATE INDEX "incidents_ouverts" ON "incidents" USING btree ("pressing_id","statut");--> statement-breakpoint
CREATE INDEX "journal_chrono" ON "journal_audit" USING btree ("pressing_id","cree_le");--> statement-breakpoint
CREATE INDEX "notifications_non_lues" ON "notifications" USING btree ("destinataire_id","lue_le");--> statement-breakpoint
CREATE INDEX "paiements_partenaire" ON "paiements" USING btree ("partenaire_id","statut");--> statement-breakpoint
CREATE UNIQUE INDEX "pieces_etiquette_par_pressing" ON "pieces" USING btree ("pressing_id","etiquette");--> statement-breakpoint
CREATE INDEX "pieces_commande" ON "pieces" USING btree ("commande_id");--> statement-breakpoint
CREATE INDEX "sessions_utilisateur" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "utilisateurs_telephone" ON "utilisateurs" USING btree ("telephone");--> statement-breakpoint
CREATE UNIQUE INDEX "utilisateurs_email" ON "utilisateurs" USING btree ("email");--> statement-breakpoint
CREATE INDEX "utilisateurs_role" ON "utilisateurs" USING btree ("pressing_id","role");--> statement-breakpoint
CREATE INDEX "verifications_identifiant" ON "verifications" USING btree ("identifier");