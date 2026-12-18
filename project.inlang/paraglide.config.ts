import { defineConfig } from "@inlang/paraglide-js";

export default defineConfig({
  outdir: "./src/paraglide",
  strategy: ["url", "localStorage", "preferredLanguage", "baseLocale"],
  localStorageKey: "lateron.website.locale.v1",
  outputStructure: "locale-modules",
  emitTsDeclarations: true,
  trailingSlash: "never",
  urlPatterns: [
    {
      pattern: "/:path(.*)?",
      localized: [
        ["zh", "/zh/:path(.*)?"],
        ["en", "/en/:path(.*)?"],
      ],
    },
  ],
});
