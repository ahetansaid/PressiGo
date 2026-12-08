import Link from "next/link";
import { Icone } from "@/components/icone";

/** Commande inexistante ou d'un autre pressing : même page, rien ne distingue les deux cas. */
export default function Introuvable() {
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Commande introuvable</h1>
      <p className="flex items-start gap-2 text-encre-2">
        <Icone nom="alerte" className="mt-1 size-5" />
        <span>Cette commande n&apos;existe pas ou n&apos;appartient pas à votre pressing. Vérifiez le lien ou retrouvez-la sur le tableau.</span>
      </p>
      <Link href="/atelier" className="inline-flex min-h-12 w-fit items-center gap-2 rounded-full px-5 font-semibold ring-1 ring-trait hover:bg-coque">
        <Icone nom="gauche" /> Retour au tableau
      </Link>
    </div>
  );
}
