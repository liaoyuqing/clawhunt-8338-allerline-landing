import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { renderPage } from "./src/template";

function readIcon(name: string): string {
  return readFileSync(fileURLToPath(new URL("../assets/icons/" + name, import.meta.url)), "utf8").trim();
}

const ICONS = {
  sync: readIcon("feature-sync.svg"),
  clock: readIcon("feature-clock.svg"),
  shield: readIcon("feature-shield.svg"),
  logo: readIcon("logo.svg"),
};

/**
 * Prerenders the landing page into index.html at build time.
 * The static markup gives an instant first paint (no JavaScript needed to see the page);
 * src/app.ts only adds the interactive layer on top of it.
 */
function prerender(): Plugin {
  return {
    name: "allerline-prerender",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return html.replace(
          '<div id="app"></div>',
          '<div id="app">' + renderPage(initialState(), ICONS) + "</div>",
        );
      },
    },
  };
}

function initialState() {
  /* Mirrors the initial matrix in src/matrix.ts (6 dishes x 8 allergens, 17 hits). */
  const allergens = ["gluten", "eggs", "milk", "crustaceans", "fish", "soya", "nuts", "sesame"];
  const dishes: Array<[string, string[]]> = [
    ["scones", ["gluten", "eggs", "milk"]],
    ["tomato-basil-soup", ["gluten", "milk"]],
    ["smoked-haddock-chowder", ["crustaceans", "fish", "milk", "gluten"]],
    ["wild-mushroom-risotto", ["milk", "soya"]],
    ["lemon-polenta-cake", ["eggs", "milk", "nuts"]],
    ["sesame-flatbread", ["gluten", "sesame", "soya"]],
  ];
  const matrix: Record<string, Record<string, boolean>> = {};
  for (const [id, contains] of dishes) {
    const row: Record<string, boolean> = {};
    for (const allergen of allergens) row[allergen] = contains.includes(allergen);
    matrix[id] = row;
  }
  return { matrix, selected: "scones" } as never;
}

export default defineConfig({
  base: "./",
  plugins: [prerender()],
  server: {
    fs: {
      allow: [".."],
    },
  },
  build: {
    target: "es2020",
    sourcemap: false,
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
