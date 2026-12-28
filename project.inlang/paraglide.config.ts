import { defineConfig } from "@inlang/paraglide-js";
import {
  LOCALE_STORAGE_KEY,
  PARAGLIDE_URL_PATTERNS,
} from "../src/lib/siteConfig.ts";

export default defineConfig({
  outdir: "./src/paraglide",
  strategy: ["url", "localStorage", "preferredLanguage", "baseLocale"],
  localStorageKey: LOCALE_STORAGE_KEY,
  outputStructure: "locale-modules",
  emitTsDeclarations: true,
  trailingSlash: "never",
  urlPatterns: PARAGLIDE_URL_PATTERNS,
});
