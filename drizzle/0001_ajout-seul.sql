-- Historique et journal en ajout seul (ADR-001 §3) : toute modification ou suppression est refusée,
-- y compris par l'application. Seul un superutilisateur peut désactiver le trigger, et cela se voit.
CREATE OR REPLACE FUNCTION refuser_modification() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'La table % est en ajout seul : % interdit', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER evenements_commande_ajout_seul
  BEFORE UPDATE OR DELETE ON evenements_commande
  FOR EACH ROW EXECUTE FUNCTION refuser_modification();
--> statement-breakpoint
CREATE TRIGGER journal_audit_ajout_seul
  BEFORE UPDATE OR DELETE ON journal_audit
  FOR EACH ROW EXECUTE FUNCTION refuser_modification();
--> statement-breakpoint
CREATE TRIGGER evenements_commande_pas_de_truncate
  BEFORE TRUNCATE ON evenements_commande
  FOR EACH STATEMENT EXECUTE FUNCTION refuser_modification();
--> statement-breakpoint
CREATE TRIGGER journal_audit_pas_de_truncate
  BEFORE TRUNCATE ON journal_audit
  FOR EACH STATEMENT EXECUTE FUNCTION refuser_modification();
