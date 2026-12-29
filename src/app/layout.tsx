import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { FournisseurAnimations } from "@/components/fournisseur-animations";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: { default: "PressiGo · Votre pressing, mieux organisé", template: "%s · PressiGo" },
  description:
    "PressiGo relie partenaires, atelier et gestion d'un pressing : chaque article suivi de la prise de commande à la restitution, avec une preuve à chaque passage de main.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f4f0" },
    { media: "(prefers-color-scheme: dark)", color: "#08090d" },
  ],
};

/**
 * Applique le thème avant le premier affichage (évite le flash) :
 * choix enregistré, sinon préférence du système.
 */
const scriptTheme = `try{var t=localStorage.getItem("theme");if(t!=="jour"&&t!=="nuit")t=matchMedia("(prefers-color-scheme: dark)").matches?"nuit":"jour";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${geist.variable} ${geistMono.variable} ${instrument.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTheme }} />
      </head>
      <body className="relative isolate min-h-full flex flex-col">
        <div className="halos" aria-hidden="true" />
        <a href="#contenu" className="lien-evitement">
          Aller au contenu
        </a>
        <FournisseurAnimations>{children}</FournisseurAnimations>
      </body>
    </html>
  );
}
