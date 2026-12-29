// Allerline allergen matrix — pure, dependency-free domain logic.
// Everything here is deterministic and unit-testable without a DOM.

export const ALLERGENS = [
  "gluten",
  "eggs",
  "milk",
  "crustaceans",
  "fish",
  "soya",
  "nuts",
  "sesame",
] as const;

export type Allergen = (typeof ALLERGENS)[number];

export const DISHES = [
  { id: "scones", name: "Scones", allergens: ["gluten", "eggs", "milk"] },
  { id: "tomato-basil-soup", name: "Tomato & Basil Soup", allergens: ["gluten", "milk"] },
  {
    id: "smoked-haddock-chowder",
    name: "Smoked Haddock Chowder",
    allergens: ["crustaceans", "fish", "milk", "gluten"],
  },
  { id: "wild-mushroom-risotto", name: "Wild Mushroom Risotto", allergens: ["milk", "soya"] },
  { id: "lemon-polenta-cake", name: "Lemon Polenta Cake", allergens: ["eggs", "milk", "nuts"] },
  { id: "sesame-flatbread", name: "Sesame Flatbread", allergens: ["gluten", "sesame", "soya"] },
] as const;

export type DishId = (typeof DISHES)[number]["id"];
export type Matrix = Record<DishId, Record<Allergen, boolean>>;
export type DishBadges = { glutenFree: boolean; dairyFree: boolean; nutFree: boolean };

export interface MatrixState {
  matrix: Matrix;
  selected: DishId;
}

export interface MatrixCounts {
  total: number;
  rows: Record<DishId, number>;
  columns: Record<Allergen, number>;
}

export interface DishDetail {
  dishId: DishId;
  name: string;
  contains: Allergen[];
  badges: DishBadges;
}

export const STORAGE_KEY = "allerline-matrix";
export const STORAGE_VERSION = 1;

/** Fresh initial matrix: every dish contains exactly its listed allergens. */
export function initialMatrix(): Matrix {
  const matrix = {} as Matrix;
  for (const dish of DISHES) {
    const row = {} as Record<Allergen, boolean>;
    for (const allergen of ALLERGENS) {
      row[allergen] = (dish.allergens as readonly Allergen[]).includes(allergen);
    }
    matrix[dish.id] = row;
  }
  return matrix;
}

/** Reset target: initial matrix plus the default selected dish (Scones). */
export function reset(): MatrixState {
  return { matrix: initialMatrix(), selected: "scones" };
}

/** Toggle one cell and return a new matrix; the input is never mutated. */
export function toggleCell(matrix: Matrix, dishId: DishId, allergen: Allergen): Matrix {
  return {
    ...matrix,
    [dishId]: { ...matrix[dishId], [allergen]: !matrix[dishId][allergen] },
  };
}

/** Row totals, column totals and the grand total (all derived from the matrix). */
export function counts(matrix: Matrix): MatrixCounts {
  const rows = {} as Record<DishId, number>;
  const columns = {} as Record<Allergen, number>;
  for (const allergen of ALLERGENS) columns[allergen] = 0;
  let total = 0;
  for (const dish of DISHES) {
    let rowTotal = 0;
    for (const allergen of ALLERGENS) {
      if (matrix[dish.id][allergen]) {
        rowTotal += 1;
        columns[allergen] += 1;
      }
    }
    rows[dish.id] = rowTotal;
    total += rowTotal;
  }
  return { total, rows, columns };
}

/** Allergens a dish currently contains, in canonical column order. */
export function containsOf(matrix: Matrix, dishId: DishId): Allergen[] {
  return ALLERGENS.filter((allergen) => matrix[dishId][allergen]);
}

/** Detail for the selected dish: canonical allergen list plus the three badges. */
export function dishDetail(matrix: Matrix, dishId: DishId): DishDetail {
  const dish = DISHES.find((entry) => entry.id === dishId);
  if (!dish) throw new Error("Unknown dish: " + dishId);
  return {
    dishId,
    name: dish.name,
    contains: containsOf(matrix, dishId),
    badges: {
      glutenFree: !matrix[dishId].gluten,
      dairyFree: !matrix[dishId].milk,
      nutFree: !matrix[dishId].nuts,
    },
  };
}

/** Six-line plain-text menu summary, one line per dish, in menu order. */
export function exportSummary(matrix: Matrix): string {
  return DISHES.map((dish) => {
    const contains = containsOf(matrix, dish.id);
    return dish.name + ": " + (contains.length > 0 ? contains.join(", ") : "none");
  }).join("\n");
}

/** Serialize matrix + selected dish for local persistence. */
export function serialize(state: MatrixState): string {
  return JSON.stringify({
    version: STORAGE_VERSION,
    matrix: state.matrix,
    selected: state.selected,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Parse persisted state; anything malformed falls back to the initial state. */
export function parse(raw: string | null | undefined): MatrixState {
  if (typeof raw !== "string" || raw.trim() === "") return reset();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return reset();
  }
  if (!isRecord(data) || data.version !== STORAGE_VERSION) return reset();
  if (!isRecord(data.matrix) || typeof data.selected !== "string") return reset();
  const selected = data.selected;
  if (!DISHES.some((dish) => dish.id === selected)) return reset();

  const matrix = {} as Matrix;
  for (const dish of DISHES) {
    const rawRow = data.matrix[dish.id];
    if (!isRecord(rawRow)) return reset();
    const row = {} as Record<Allergen, boolean>;
    for (const allergen of ALLERGENS) {
      if (typeof rawRow[allergen] !== "boolean") return reset();
      row[allergen] = rawRow[allergen];
    }
    matrix[dish.id] = row;
  }
  return { matrix, selected: selected as DishId };
}
