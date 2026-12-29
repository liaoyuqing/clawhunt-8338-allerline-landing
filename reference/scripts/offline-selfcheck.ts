/**
 * Offline self-check — deterministic, no network, no browser, no npm install.
 *
 *   cd reference
 *   node scripts/offline-selfcheck.ts
 *   (on Node 20.x add: node --experimental-strip-types scripts/offline-selfcheck.ts)
 *
 * It imports ONLY the pure domain module src/matrix.ts, which has no imports of its own,
 * so a reviewer can verify the core code paths with nothing but a Node binary.
 * Every line is: <PASS|FAIL> <id> | expected <...> | actual <...>
 * Exit code 0 = all assertions passed, 1 = at least one failed.
 */
import {
  ALLERGENS,
  DISHES,
  STORAGE_KEY,
  counts,
  dishDetail,
  exportSummary,
  initialMatrix,
  parse,
  reset,
  serialize,
  toggleCell,
} from "../src/matrix.ts";

let failures = 0;
let total = 0;

function check(id: string, expected: string, actual: string): void {
  total += 1;
  const ok = expected === actual;
  if (!ok) failures += 1;
  process.stdout.write(
    (ok ? "PASS " : "FAIL ") +
      id +
      " | expected " +
      expected +
      " | actual " +
      actual +
      "\n",
  );
}

function checkNum(id: string, expected: number, actual: number): void {
  check(id, String(expected), String(actual));
}

const matrix = initialMatrix();
const base = counts(matrix);

/* ---- A. initial menu (rubric F1) ---- */
checkNum("A01 initial-total", 17, base.total);
checkNum("A02 initial-gluten-column", 4, base.columns.gluten);
checkNum("A03 initial-milk-column", 5, base.columns.milk);
check("A04 initial-row-counts", "scones=3,tomato-basil-soup=2,smoked-haddock-chowder=4,wild-mushroom-risotto=2,lemon-polenta-cake=3,sesame-flatbread=3",
  DISHES.map((dish) => dish.id + "=" + base.rows[dish.id]).join(","));
check("A05 initial-cell-count", "48", String(DISHES.length * ALLERGENS.length));

/* ---- B. selected dish detail and badges (rubric F1, F3) ---- */
const scones = dishDetail(matrix, "scones");
check("B01 scones-contains", "gluten,eggs,milk", scones.contains.join(","));
check("B02 scones-detail-text", "含：gluten、eggs、milk", "含：" + scones.contains.join("、"));
check("B03 scones-badges", "glutenFree=false,dairyFree=false,nutFree=true",
  "glutenFree=" + scones.badges.glutenFree + ",dairyFree=" + scones.badges.dairyFree + ",nutFree=" + scones.badges.nutFree);

const risotto = dishDetail(matrix, "wild-mushroom-risotto");
check("C01 risotto-contains", "milk,soya", risotto.contains.join(","));
check("C02 risotto-badges", "glutenFree=true,dairyFree=false,nutFree=true",
  "glutenFree=" + risotto.badges.glutenFree + ",dairyFree=" + risotto.badges.dairyFree + ",nutFree=" + risotto.badges.nutFree);

/* ---- D. toggling one cell updates row / column / total (rubric F2, F4) ---- */
const polentaOff = toggleCell(matrix, "lemon-polenta-cake", "nuts");
const polentaCounts = counts(polentaOff);
checkNum("D01 polenta-nuts-off-row", 2, polentaCounts.rows["lemon-polenta-cake"]);
checkNum("D02 polenta-nuts-off-column", 0, polentaCounts.columns.nuts);
checkNum("D03 polenta-nuts-off-total", 16, polentaCounts.total);
check("D04 polenta-nuts-off-badge", "nutFree=true", "nutFree=" + dishDetail(polentaOff, "lemon-polenta-cake").badges.nutFree);
const polentaBack = toggleCell(polentaOff, "lemon-polenta-cake", "nuts");
checkNum("D05 polenta-nuts-back-total", 17, counts(polentaBack).total);
check("D06 polenta-nuts-back-badge", "nutFree=false", "nutFree=" + dishDetail(polentaBack, "lemon-polenta-cake").badges.nutFree);

const sconesOff = toggleCell(matrix, "scones", "gluten");
const sconesCounts = counts(sconesOff);
checkNum("E01 scones-gluten-off-gluten-column", 3, sconesCounts.columns.gluten);
checkNum("E02 scones-gluten-off-row", 2, sconesCounts.rows.scones);
checkNum("E03 scones-gluten-off-total", 16, sconesCounts.total);
check("E04 scones-gluten-off-badge", "glutenFree=true", "glutenFree=" + dishDetail(sconesOff, "scones").badges.glutenFree);
check("E05 scones-gluten-off-contains", "eggs,milk", dishDetail(sconesOff, "scones").contains.join(","));

/* ---- E. toggleCell does not mutate its input (rubric Q2) ---- */
checkNum("F01 original-matrix-untouched", 17, counts(matrix).total);
check("F02 toggle-twice-equals-original", "true", String(JSON.stringify(toggleCell(sconesOff, "scones", "gluten")) === JSON.stringify(matrix)));

/* ---- F. exported summary (rubric F4) ---- */
const summary = exportSummary(matrix);
const summaryLines = summary.split("\n");
checkNum("G01 summary-line-count", 6, summaryLines.length);
check("G02 summary-first-line", "Scones: gluten, eggs, milk", summaryLines[0]);
check("G03 summary-after-uncheck", "Scones: eggs, milk", exportSummary(sconesOff).split("\n")[0]);
check("G04 summary-line-6", "Sesame Flatbread: gluten, soya, sesame", summaryLines[5]);

/* ---- G. persistence contract (rubric F5) ---- */
const state = { matrix: polentaOff, selected: "lemon-polenta-cake" as const };
const raw = serialize(state);
check("H01 storage-key-name", "allerline-matrix", STORAGE_KEY);
check("H02 serialize-version", "1", String(JSON.parse(raw).version));
check("H03 serialize-selected", "lemon-polenta-cake", String(JSON.parse(raw).selected));
check("H04 serialize-nuts-cell", "false", String(JSON.parse(raw).matrix["lemon-polenta-cake"].nuts));
check("H05 parse-roundtrip-equals", "true", String(JSON.stringify(parse(raw)) === JSON.stringify(state)));
check("H06 parse-invalid-falls-back", "true", String(JSON.stringify(parse("not-json")) === JSON.stringify(reset())));
check("H07 parse-missing-falls-back", "true", String(JSON.stringify(parse(null)) === JSON.stringify(reset())));

/* ---- H. reset (rubric F5) ---- */
const fresh = reset();
check("I01 reset-total", "17", String(counts(fresh.matrix).total));
check("I02 reset-selected", "scones", fresh.selected);
check("I03 reset-detail", "含：gluten、eggs、milk", "含：" + dishDetail(fresh.matrix, fresh.selected).contains.join("、"));

process.stdout.write("SUMMARY pass=" + (total - failures) + " fail=" + failures + " total=" + total + "\n");
process.exit(failures === 0 ? 0 : 1);