import type { NextConfig } from "next";

/** En-têtes de sécurité sur toutes les réponses (anti-clickjacking obligatoire, cf. ADR-001 §5). */
const enTetesSecurite = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // photo d'incident réduite dans le navigateur (~300 Ko) ; le service refuse au-delà de 3 Mo
      bodySizeLimit: "4mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: enTetesSecurite },
      // photos d'incident : ces en-têtes écrasent ceux de la route ; la dernière règle l'emporte.
      // Un fichier piégé qui passerait la vérification ne pourrait rien exécuter.
      {
        source: "/api/photos/:path*",
        headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'; sandbox" }],
      },
    ];
  },
};

export default nextConfig;
