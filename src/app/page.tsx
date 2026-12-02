import Image from "next/image";
import Link from "next/link";
import { Apparition, ElementEchelonne, ListeEchelonnee } from "@/components/apparition";
import { BasculeTheme } from "@/components/bascule-theme";
import { Icone, type NomIcone } from "@/components/icone";
import { Logo } from "@/components/logo";
import { VisuelHero } from "@/components/accueil/visuel-hero";
import photoPartenaire from "../../public/images/partenaire-telephone.jpg";
import photoAtelier from "../../public/images/atelier-panier-linge.jpg";
import photoSoin from "../../public/images/soin-linge-etendu.jpg";
import photoRemise from "../../public/images/remise-linge-plie.jpg";

/* Contenu tiré du document projet v1.0 (§6 circuit, §2 profils, §5 finance). Aucun chiffre inventé. */
const CIRCUIT: { titre: string; texte: string; icone: NomIcone; qui: string }[] = [
  { titre: "Prise de commande", texte: "Chez le client : articles, état constaté, tarif, date promise.", icone: "telephone", qui: "Partenaire" },
  { titre: "Transmission", texte: "La commande arrive aussitôt à l'atelier.", icone: "fleche", qui: "PressiGo" },
  { titre: "Réception vérifiée", texte: "Chaque article est contrôlé au dépôt, écarts signalés.", icone: "main", qui: "Partenaire et atelier" },
  { titre: "Cinq étapes", texte: "Étiquetage, lavage, tri, repassage, rangement : chacune validée.", icone: "goutte", qui: "Atelier" },
  { titre: "Commande prête", texte: "Le partenaire est prévenu automatiquement.", icone: "cloche", qui: "PressiGo" },
  { titre: "Remise tracée", texte: "Le partenaire vérifie et confirme la récupération.", icone: "sac", qui: "Partenaire et atelier" },
  { titre: "Restitution", texte: "Remise au client et clôture de la commande.", icone: "check", qui: "Partenaire" },
  { titre: "Règlement", texte: "Paiements constatés, soldes mis à jour.", icone: "portefeuille", qui: "Gestionnaire" },
];

const PROMESSES: { chiffre: string; texte: string }[] = [
  { chiffre: "5", texte: "étapes de traitement, chacune validée et horodatée" },
  { chiffre: "4", texte: "espaces : partenaire, atelier, gestion, administration" },
  { chiffre: "1", texte: "seul circuit, de la prise de commande à la restitution" },
];

const PREUVES: { titre: string; texte: string; icone: NomIcone }[] = [
  {
    titre: "Vérification au dépôt et à la remise",
    texte: "Article par article, à deux. Avant : sous la responsabilité du partenaire. Après : sous celle du pressing.",
    icone: "main",
  },
  {
    titre: "Incidents situés sans discussion",
    texte: "Tache, article abîmé ou manquant : décrit, photographié, rattaché à l'étape où il a été constaté.",
    icone: "alerte",
  },
  {
    titre: "Un journal que personne ne peut effacer",
    texte: "Chaque action est datée et signée. Aucune action anonyme, aucune ligne supprimable.",
    icone: "journal",
  },
];

export default function Accueil() {
  return (
    <>
      {/* ---------- îlot de navigation ---------- */}
      <header className="sticky top-[calc(env(safe-area-inset-top,0px)+0.75rem)] z-30 px-4">
        <nav
          aria-label="Navigation principale"
          className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 rounded-full bg-surface/75 py-1.5 pr-1.5 pl-4 shadow-fusion ring-1 ring-trait backdrop-blur-xl"
        >
          <Link href="/" aria-label="PressiGo, accueil">
            <Logo />
          </Link>
          <ul className="hidden items-center gap-1 text-[0.9375rem] text-encre-2 md:flex">
            {[
              ["#circuit", "Le circuit"],
              ["#profils", "Pour qui"],
              ["#confiance", "Confiance"],
            ].map(([h, l]) => (
              <li key={h}>
                <a href={h} className="inline-flex min-h-11 items-center rounded-full px-4 transition-colors duration-500 ease-ressort hover:bg-coque hover:text-encre">
                  {l}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-1">
            <BasculeTheme />
            <Link
              href="/connexion"
              className="inline-flex min-h-11 items-center rounded-full bg-encre px-5 text-[0.9375rem] font-semibold text-fond transition-transform duration-500 ease-ressort active:scale-[0.98]"
            >
              Se connecter
            </Link>
          </div>
        </nav>
      </header>

      <main id="contenu" tabIndex={-1} className="overflow-x-clip">
        {/* ---------- héros ---------- */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-16 px-4 pt-16 pb-24 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-24 lg:pb-36">
          <Apparition>
            <p className="inline-flex items-center gap-2 rounded-full bg-coque px-3 py-1 text-xs font-medium tracking-[0.16em] text-encre-2 uppercase ring-1 ring-trait">
              <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
              Gestion de pressing
            </p>
            <h1 className="mt-5 font-display text-[clamp(3rem,7.5vw,5.75rem)] leading-[0.95] tracking-[-0.025em] text-balance">
              Votre pressing, <em className="text-accent">mieux organisé.</em>
            </h1>
            <p className="mt-6 max-w-[54ch] text-lg leading-relaxed text-encre-2">
              PressiGo relie vos partenaires sur le terrain, votre atelier et votre gestion. Chaque article est suivi de la prise de commande chez
              le client jusqu&apos;à sa restitution, avec une preuve à chaque passage de main.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/connexion"
                className="group inline-flex min-h-[52px] items-center gap-4 rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent shadow-[0_14px_30px_-14px_var(--accent)] transition-transform duration-500 ease-ressort active:scale-[0.98]"
              >
                Accéder à mon espace
                <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15 transition-transform duration-700 ease-ressort group-hover:translate-x-1 group-hover:-translate-y-px group-hover:scale-105">
                  <Icone nom="fleche" />
                </span>
              </Link>
              <a
                href="#circuit"
                className="inline-flex min-h-[52px] items-center rounded-full px-6 font-semibold ring-1 ring-trait transition-colors duration-500 ease-ressort hover:bg-coque"
              >
                Voir le circuit
              </a>
            </div>
          </Apparition>
          <VisuelHero />
        </section>

        {/* ---------- promesses ---------- */}
        <section aria-label="PressiGo en bref" className="border-y border-trait bg-creux/60">
          <ListeEchelonnee className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-14 sm:grid-cols-3 sm:px-8">
            {PROMESSES.map((p) => (
              <ElementEchelonne key={p.texte} className="flex items-baseline gap-4">
                <span className="font-display text-6xl leading-none text-accent">{p.chiffre}</span>
                <span className="max-w-[24ch] text-encre-2">{p.texte}</span>
              </ElementEchelonne>
            ))}
          </ListeEchelonnee>
        </section>

        {/* ---------- circuit ---------- */}
        <section id="circuit" aria-labelledby="titre-circuit" className="mx-auto w-full max-w-6xl scroll-mt-28 px-4 py-28 sm:px-8 lg:py-36">
          <Apparition className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.16em] text-encre-2 uppercase">Le circuit</p>
            <h2 id="titre-circuit" className="mt-3 font-display text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.02] tracking-[-0.02em] text-balance">
              Un seul chemin, <em className="text-accent">huit étapes</em> tracées.
            </h2>
            <p className="mt-5 text-lg text-encre-2">Toutes les commandes suivent le même circuit. On sait à tout moment où en est chaque article, et qui l&apos;a validé.</p>
          </Apparition>

          <ListeEchelonnee className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CIRCUIT.map((c, i) => (
              <ElementEchelonne key={c.titre} className="coque">
                <div className="coeur flex h-full flex-col gap-3 p-5">
                  <div className="flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-full bg-accent-doux text-accent">
                      <Icone nom={c.icone} />
                    </span>
                    <span className="font-mono text-sm text-encre-2">{String(i + 1).padStart(2, "0")}</span>
                  </div>
                  <h3 className="text-lg font-semibold tracking-tight">{c.titre}</h3>
                  <p className="text-[0.9375rem] text-encre-2">{c.texte}</p>
                  <p className="mt-auto pt-1 text-sm font-medium text-encre">{c.qui}</p>
                </div>
              </ElementEchelonne>
            ))}
          </ListeEchelonnee>
        </section>

        {/* ---------- profils ---------- */}
        <section id="profils" aria-labelledby="titre-profils" className="scroll-mt-28 bg-creux/60 py-28 lg:py-36">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-8">
            <Apparition className="max-w-2xl">
              <p className="text-xs font-medium tracking-[0.16em] text-encre-2 uppercase">Pour qui</p>
              <h2 id="titre-profils" className="mt-3 font-display text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.02] tracking-[-0.02em] text-balance">
                Chacun son espace, <em className="text-accent">tous reliés.</em>
              </h2>
            </Apparition>

            <div className="mt-14 grid gap-5 lg:grid-cols-12">
              <Apparition className="coque lg:col-span-7">
                <article className="coeur grid h-full overflow-hidden sm:grid-cols-2">
                  <Image src={photoPartenaire} alt="Une partenaire souriante montre son téléphone." placeholder="blur" sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw" className="h-full min-h-64 w-full object-cover" />
                  <div className="flex flex-col gap-3 p-7">
                    <span className="inline-flex w-fit items-center gap-2 rounded-full bg-accent-doux px-3 py-1 text-sm font-medium text-accent">
                      <Icone nom="telephone" className="size-4" /> Partenaire · téléphone
                    </span>
                    <h3 className="font-display text-3xl leading-tight">Prendre une commande en quatre gestes</h3>
                    <p className="text-encre-2">Client, articles et état constaté, date promise, récapitulatif avec votre marge. Vous suivez ensuite chaque commande en temps réel.</p>
                  </div>
                </article>
              </Apparition>

              <Apparition className="coque lg:col-span-5" delai={0.08}>
                <article className="coeur flex h-full flex-col overflow-hidden">
                  <Image src={photoAtelier} alt="Un blanchisseur souriant porte un panier de linge devant les machines." placeholder="blur" sizes="(min-width: 1024px) 40vw, 100vw" className="aspect-[16/9] h-auto w-full object-cover" />
                  <div className="flex flex-col gap-3 p-7">
                    <span className="inline-flex w-fit items-center gap-2 rounded-full bg-lavage-fond px-3 py-1 text-sm font-medium text-lavage">
                      <Icone nom="goutte" className="size-4" /> Atelier · tablette
                    </span>
                    <h3 className="font-display text-3xl leading-tight">Valider chaque étape d&apos;un geste</h3>
                    <p className="text-encre-2">Une colonne par étape, de gros boutons, les retards en évidence.</p>
                  </div>
                </article>
              </Apparition>

              {[
                { icone: "graphique" as const, titre: "Gestionnaire", texte: "Paiements constatés, soldes des partenaires, dépenses et situation financière.", teinte: "bg-etiq-fond text-etiq" },
                { icone: "groupe" as const, titre: "Administrateur", texte: "Comptes et droits, catalogue et double tarification, journal d'activité.", teinte: "bg-tri-fond text-tri" },
              ].map((p, i) => (
                <Apparition key={p.titre} className="coque lg:col-span-6" delai={0.06 * (i + 1)}>
                  <article className="coeur flex h-full items-start gap-5 p-7">
                    <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${p.teinte}`}>
                      <Icone nom={p.icone} className="size-6" />
                    </span>
                    <div>
                      <h3 className="text-xl font-semibold tracking-tight">{p.titre} · ordinateur</h3>
                      <p className="mt-1.5 text-encre-2">{p.texte}</p>
                    </div>
                  </article>
                </Apparition>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- confiance ---------- */}
        <section id="confiance" aria-labelledby="titre-confiance" className="mx-auto grid w-full max-w-6xl scroll-mt-28 items-center gap-14 px-4 py-28 sm:px-8 lg:grid-cols-2 lg:py-36">
          <Apparition className="relative order-last lg:order-first">
            <div className="coque rotate-[-1.5deg] max-md:rotate-0">
              <div className="coeur overflow-hidden">
                <Image src={photoRemise} alt="Une pile de linge blanc plié, tenue à deux mains au moment de la remise." placeholder="blur" sizes="(min-width: 1024px) 45vw, 100vw" className="aspect-[4/3] h-auto w-full object-cover" />
              </div>
            </div>
            <div className="coque absolute -right-3 -bottom-10 hidden w-48 rotate-[3deg] sm:block">
              <div className="coeur overflow-hidden">
                <Image src={photoSoin} alt="" placeholder="blur" sizes="200px" className="aspect-square h-auto w-full object-cover" />
              </div>
            </div>
          </Apparition>

          <div>
            <Apparition>
              <p className="text-xs font-medium tracking-[0.16em] text-encre-2 uppercase">Confiance</p>
              <h2 id="titre-confiance" className="mt-3 font-display text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.02] tracking-[-0.02em] text-balance">
                La preuve à chaque <em className="text-accent">passage de main.</em>
              </h2>
            </Apparition>
            <ListeEchelonnee className="mt-10 grid gap-6">
              {PREUVES.map((p) => (
                <ElementEchelonne key={p.titre} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ok-fond text-ok">
                    <Icone nom={p.icone} />
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight">{p.titre}</h3>
                    <p className="mt-1 max-w-[52ch] text-encre-2">{p.texte}</p>
                  </div>
                </ElementEchelonne>
              ))}
            </ListeEchelonnee>
          </div>
        </section>

        {/* ---------- finance ---------- */}
        <section aria-labelledby="titre-finance" className="px-4 pb-28 sm:px-8 lg:pb-36">
          <Apparition className="coque mx-auto max-w-6xl">
            <div className="coeur grid items-center gap-8 p-8 sm:p-12 lg:grid-cols-[1.2fr_1fr]">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-attente-fond px-3 py-1 text-sm font-medium text-attente">
                  <Icone nom="bouclier" className="size-4" /> Aucun encaissement en ligne
                </span>
                <h2 id="titre-finance" className="mt-4 font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-[-0.02em] text-balance">
                  Vos comptes, sans double saisie.
                </h2>
                <p className="mt-4 max-w-[56ch] text-lg text-encre-2">
                  Espèces ou mobile money : les paiements restent hors de PressiGo. Ils y sont constatés puis confirmés par le gestionnaire. Les
                  montants viennent des commandes elles-mêmes, et chaque partenaire voit sa marge et son solde.
                </p>
              </div>
              <dl className="grid gap-3" aria-label="Exemple de commande">
                {[
                  ["Total client", "6 400 F"],
                  ["Dû au pressing", "4 550 F"],
                  ["Marge du partenaire", "1 850 F"],
                ].map(([l, v], i) => (
                  <div key={l} className={`flex items-center justify-between rounded-2xl px-5 py-4 ${i === 2 ? "bg-accent-doux" : "bg-creux ring-1 ring-trait"}`}>
                    <dt className="text-encre-2">{l}</dt>
                    <dd className={`font-mono text-xl ${i === 2 ? "text-accent" : ""}`}>{v}</dd>
                  </div>
                ))}
                <p className="text-sm text-encre-2">Exemple : 3 chemises, 2 pantalons, 1 boubou bazin, 1 drap.</p>
              </dl>
            </div>
          </Apparition>
        </section>

        {/* ---------- appel final ---------- */}
        <section aria-labelledby="titre-final" className="px-4 pb-24 text-center sm:px-8">
          <Apparition className="mx-auto max-w-3xl">
            <h2 id="titre-final" className="font-display text-[clamp(2.5rem,6vw,4.5rem)] leading-[1] tracking-[-0.025em] text-balance">
              Prêt à mieux <em className="text-accent">organiser</em> votre pressing ?
            </h2>
            <Link
              href="/connexion"
              className="group mt-10 inline-flex min-h-[52px] items-center gap-4 rounded-full bg-accent py-1.5 pr-1.5 pl-6 font-semibold text-sur-accent shadow-[0_14px_30px_-14px_var(--accent)] transition-transform duration-500 ease-ressort active:scale-[0.98]"
            >
              Accéder à mon espace
              <span className="grid size-10 place-items-center rounded-full bg-sur-accent/15 transition-transform duration-700 ease-ressort group-hover:translate-x-1 group-hover:-translate-y-px group-hover:scale-105">
                <Icone nom="fleche" />
              </span>
            </Link>
          </Apparition>
        </section>
      </main>

      <footer className="border-t border-trait">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-encre-2 sm:px-8">
          <div className="flex items-center gap-4">
            <Logo />
            <span>Votre pressing, mieux organisé.</span>
          </div>
          <p>© 2026 Drwintech SaaS Solutions · Photos : Pexels</p>
        </div>
      </footer>
    </>
  );
}
