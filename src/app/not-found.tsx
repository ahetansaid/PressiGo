import Link from "next/link";

export default function PageIntrouvable() {
  return (
    <main id="contenu" className="mx-auto grid min-h-dvh max-w-xl content-center gap-4 px-5 py-12">
      <h1 className="font-display text-[clamp(2.25rem,6vw,3.5rem)] leading-none tracking-[-0.02em]">Page introuvable</h1>
      <p className="text-encre-2">Le lien est peut-être incomplet, ou la page n&apos;existe plus.</p>
      <Link
        href="/"
        className="inline-flex min-h-12 w-fit items-center rounded-full px-5 font-semibold ring-1 ring-trait hover:bg-coque"
      >
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
