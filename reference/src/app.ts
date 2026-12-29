// Allerline landing page — VanJS 1.5 state + derived views.
//
// The page markup is prerendered at build time (see vite.config.ts + src/template.ts), so the first
// paint needs no JavaScript at all. This module adds the interactive layer: VanJS states for the
// matrix / selected dish / export flag, derived views for counts, detail and summary, one DOM sync
// binding, and delegated event handlers. When the markup is missing (e.g. dev server without the
// prerender plugin) the same templates render the page client-side.
import van from "vanjs-core";
import copy from "../../assets/copy.json";
import {
  ALLERGENS,
  DISHES,
  STORAGE_KEY,
  counts,
  dishDetail,
  exportSummary,
  parse,
  reset,
  serialize,
  toggleCell,
} from "./matrix";
import type { Allergen, DishId, Matrix, MatrixState } from "./matrix";
import {
  BADGES,
  detailContainsText,
  matrixFootHtml,
  matrixHeadRowHtml,
  matrixRowHtml,
  renderPage,
} from "./template";
import syncIcon from "../../assets/icons/feature-sync.svg?raw";
import clockIcon from "../../assets/icons/feature-clock.svg?raw";
import shieldIcon from "../../assets/icons/feature-shield.svg?raw";
import logoIcon from "../../assets/icons/logo.svg?raw";
import "./styles.css";

const ICONS = { sync: syncIcon, clock: clockIcon, shield: shieldIcon, logo: logoIcon };

/* ---------- persistence ---------- */

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStorage(value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* Storage can be unavailable (private mode / quota). The page keeps working in memory. */
  }
}

/* ---------- state: VanJS states + derived views ---------- */

const boot = parse(readStorage());
const matrix = van.state<Matrix>(boot.matrix);
const selected = van.state<DishId>(boot.selected);
const exported = van.state(false);
const totals = van.derive(() => counts(matrix.val));
const detail = van.derive(() => dishDetail(matrix.val, selected.val));
const summary = van.derive(() => exportSummary(matrix.val));

function persist(): void {
  writeStorage(serialize({ matrix: matrix.val, selected: selected.val }));
}

function selectDish(dishId: DishId): void {
  selected.val = dishId;
  persist();
}

function flipCell(dishId: DishId, allergen: Allergen): void {
  matrix.val = toggleCell(matrix.val, dishId, allergen);
  persist();
}

function resetMatrix(): void {
  const fresh = reset();
  matrix.val = fresh.matrix;
  selected.val = fresh.selected;
  exported.val = false;
  writeStorage(null);
}

/* ---------- reactive DOM sync (single VanJS binding) ---------- */

function syncDom(): void {
  const root = document.getElementById("app");
  if (!root) return;
  const currentMatrix = matrix.val;
  const currentSelected = selected.val;
  const currentTotals = totals.val;
  const currentDetail = detail.val;
  const currentSummary = summary.val;

  for (const dish of DISHES) {
    const row = root.querySelector<HTMLTableRowElement>('tr[data-dish="' + dish.id + '"]');
    if (row) row.setAttribute("data-selected", String(currentSelected === dish.id));
    const dishButton = root.querySelector<HTMLButtonElement>('[data-dish-select="' + dish.id + '"]');
    if (dishButton) dishButton.setAttribute("aria-pressed", String(currentSelected === dish.id));
    const rowCount = root.querySelector<HTMLElement>('[data-row-count="' + dish.id + '"]');
    if (rowCount) rowCount.textContent = String(currentTotals.rows[dish.id]);

    for (const allergen of ALLERGENS) {
      const cell = root.querySelector<HTMLButtonElement>(
        '[data-cell][data-dish="' + dish.id + '"][data-allergen="' + allergen + '"]',
      );
      if (!cell) continue;
      const on = currentMatrix[dish.id][allergen];
      cell.classList.toggle("cell--on", on);
      cell.classList.toggle("cell--off", !on);
      cell.setAttribute("aria-pressed", String(on));
      cell.setAttribute("aria-label", dish.name + " 含 " + allergen + "，当前：" + (on ? "含" : "不含"));
      cell.textContent = on ? copy.icons.check : copy.icons.dash;
    }
  }

  for (const allergen of ALLERGENS) {
    const el = root.querySelector<HTMLElement>('[data-col-count="' + allergen + '"]');
    if (el) el.textContent = String(currentTotals.columns[allergen]);
  }
  const totalEl = root.querySelector<HTMLElement>('[data-total="matrix"]');
  if (totalEl) totalEl.textContent = String(currentTotals.total);

  const detailDish = root.querySelector<HTMLElement>('[data-testid="detail-dish"]');
  if (detailDish) detailDish.textContent = currentDetail.name;
  const detailContains = root.querySelector<HTMLElement>('[data-testid="detail-contains"]');
  if (detailContains) detailContains.textContent = detailContainsText(currentDetail.contains);

  for (const [key, dataName] of BADGES) {
    const el = root.querySelector<HTMLElement>('[data-badge="' + dataName + '"]');
    if (!el) continue;
    const pass = currentDetail.badges[key];
    el.classList.toggle("badge--pass", pass);
    el.classList.toggle("badge--fail", !pass);
    el.setAttribute("data-pass", String(pass));
    const symbol = el.querySelector<HTMLElement>(".badge-symbol");
    if (symbol) symbol.textContent = pass ? copy.icons.free : copy.icons.contains;
  }

  const summaryEl = root.querySelector<HTMLElement>('[data-testid="summary"]');
  if (summaryEl) summaryEl.textContent = currentSummary;
  const summaryWrap = root.querySelector<HTMLElement>('[data-testid="summary-wrap"]');
  if (summaryWrap) summaryWrap.toggleAttribute("hidden", !exported.val);
}

/* ---------- mount ---------- */

const appEl = document.getElementById("app");
if (appEl) {
  const state = { matrix: boot.matrix, selected: boot.selected } as MatrixState;

  /* Fallback render (no prerendered markup available). */
  if (!appEl.querySelector('[data-testid="matrix-scroll"]')) {
    appEl.innerHTML = renderPage(state, ICONS);
    const theadSlot = appEl.querySelector('thead[data-slot="thead"]');
    if (theadSlot) theadSlot.innerHTML = matrixHeadRowHtml(state);
    const tbodySlot = appEl.querySelector('tbody[data-slot="tbody"]');
    if (tbodySlot) {
      for (const dish of DISHES) tbodySlot.insertAdjacentHTML("beforeend", matrixRowHtml(state, dish));
    }
    const tfootSlot = appEl.querySelector('tfoot[data-slot="tfoot"]');
    if (tfootSlot) tfootSlot.innerHTML = matrixFootHtml(state);
  } else {
    /* Prerendered markup: make sure the table slots carry the initial state. */
    const theadSlot = appEl.querySelector('thead[data-slot="thead"]');
    if (theadSlot && theadSlot.children.length === 0) theadSlot.innerHTML = matrixHeadRowHtml(state);
    const tbodySlot = appEl.querySelector('tbody[data-slot="tbody"]');
    if (tbodySlot && tbodySlot.children.length === 0) {
      for (const dish of DISHES) tbodySlot.insertAdjacentHTML("beforeend", matrixRowHtml(state, dish));
    }
    const tfootSlot = appEl.querySelector('tfoot[data-slot="tfoot"]');
    if (tfootSlot && tfootSlot.children.length === 0) tfootSlot.innerHTML = matrixFootHtml(state);
  }

  /* Delegated events (works for any element, prerendered or not). */
  appEl.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const actionEl = target.closest<HTMLElement>("[data-action]");
    if (actionEl) {
      if (actionEl.dataset.action === "export") exported.val = true;
      else if (actionEl.dataset.action === "reset") resetMatrix();
      return;
    }
    const cellEl = target.closest<HTMLElement>("[data-cell]");
    if (cellEl) {
      flipCell(cellEl.dataset.dish as DishId, cellEl.dataset.allergen as Allergen);
      return;
    }
    const dishEl = target.closest<HTMLElement>("[data-dish-select]");
    if (dishEl) selectDish(dishEl.dataset.dishSelect as DishId);
  });

  /* One VanJS reactive binding: reads the state + derived views, then syncs the DOM. */
  const effectAnchor = document.createElement("span");
  effectAnchor.hidden = true;
  effectAnchor.setAttribute("aria-hidden", "true");
  effectAnchor.dataset.effect = "dom-sync";
  appEl.append(effectAnchor);
  van.add(effectAnchor, () => {
    syncDom();
    return "";
  });

  document.documentElement.dataset.ready = "true";
}