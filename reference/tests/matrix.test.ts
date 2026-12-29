import { describe, expect, it } from "vitest";
import menu from "../../assets/matrix.json";
import {
  ALLERGENS,
  DISHES,
  counts,
  dishDetail,
  exportSummary,
  initialMatrix,
  parse,
  reset,
  serialize,
  toggleCell,
} from "../src/matrix";

describe("Allerline matrix domain", () => {
  it("初始矩阵：总数 17，gluten 列 4，milk 列 5", () => {
    const total = counts(initialMatrix());
    expect(total.total).toBe(17);
    expect(total.columns.gluten).toBe(4);
    expect(total.columns.milk).toBe(5);
    expect(total.columns).toEqual({
      gluten: 4,
      eggs: 2,
      milk: 5,
      crustaceans: 1,
      fish: 1,
      soya: 2,
      nuts: 1,
      sesame: 1,
    });
    expect(total.rows).toEqual({
      scones: 3,
      "tomato-basil-soup": 2,
      "smoked-haddock-chowder": 4,
      "wild-mushroom-risotto": 2,
      "lemon-polenta-cake": 3,
      "sesame-flatbread": 3,
    });
  });

  it("初始明细：Scones 含 gluten、eggs、milk，徽标 false/false/true", () => {
    const detail = dishDetail(initialMatrix(), "scones");
    expect(detail.name).toBe("Scones");
    expect(detail.contains).toEqual(["gluten", "eggs", "milk"]);
    expect("含：" + detail.contains.join("、")).toBe("含：gluten、eggs、milk");
    expect(detail.badges).toEqual({ glutenFree: false, dairyFree: false, nutFree: true });
  });

  it("toggleCell 两次往返恢复初始", () => {
    const start = initialMatrix();
    const once = toggleCell(start, "scones", "gluten");
    expect(once).not.toBe(start);
    expect(once.scones.gluten).toBe(false);
    expect(start.scones.gluten).toBe(true);
    expect(counts(once).columns.gluten).toBe(3);
    expect(counts(once).rows.scones).toBe(2);
    expect(counts(once).total).toBe(16);
    const twice = toggleCell(once, "scones", "gluten");
    expect(twice.scones.gluten).toBe(true);
    expect(counts(twice).total).toBe(17);
    expect(twice).toEqual(start);
  });

  it("Polenta nuts 切换后行 2、nuts 列 0、总 16、无坚果✓，再点恢复 17", () => {
    const off = toggleCell(initialMatrix(), "lemon-polenta-cake", "nuts");
    expect(counts(off).rows["lemon-polenta-cake"]).toBe(2);
    expect(counts(off).columns.nuts).toBe(0);
    expect(counts(off).total).toBe(16);
    expect(dishDetail(off, "lemon-polenta-cake").badges.nutFree).toBe(true);
    const back = toggleCell(off, "lemon-polenta-cake", "nuts");
    expect(counts(back).rows["lemon-polenta-cake"]).toBe(3);
    expect(counts(back).columns.nuts).toBe(1);
    expect(counts(back).total).toBe(17);
    expect(dishDetail(back, "lemon-polenta-cake").badges.nutFree).toBe(false);
  });

  it("Risotto 徽标：无麸质✓ / 无乳✗ / 无坚果✓", () => {
    const detail = dishDetail(initialMatrix(), "wild-mushroom-risotto");
    expect(detail.contains).toEqual(["milk", "soya"]);
    expect("含：" + detail.contains.join("、")).toBe("含：milk、soya");
    expect(detail.badges).toEqual({ glutenFree: true, dairyFree: false, nutFree: true });
  });

  it("取消 Scones 的 gluten：gluten 列 3、该行 2、无麸质✓，摘要首行更新", () => {
    const changed = toggleCell(initialMatrix(), "scones", "gluten");
    const totals = counts(changed);
    expect(totals.columns.gluten).toBe(3);
    expect(totals.rows.scones).toBe(2);
    const detail = dishDetail(changed, "scones");
    expect(detail.contains).toEqual(["eggs", "milk"]);
    expect(detail.badges.glutenFree).toBe(true);
    const lines = exportSummary(changed).split("\n");
    expect(lines).toHaveLength(6);
    expect(lines[0]).toBe("Scones: eggs, milk");
  });

  it("exportSummary 恰 6 行且首行为 Scones: gluten, eggs, milk", () => {
    const summary = exportSummary(initialMatrix());
    const lines = summary.split("\n");
    expect(lines).toHaveLength(6);
    expect(summary.split("\n")).toHaveLength(6);
    expect(lines[0]).toBe("Scones: gluten, eggs, milk");
    expect(lines[1]).toBe("Tomato & Basil Soup: gluten, milk");
    expect(lines[2]).toBe("Smoked Haddock Chowder: gluten, milk, crustaceans, fish");
    expect(lines[3]).toBe("Wild Mushroom Risotto: milk, soya");
    expect(lines[4]).toBe("Lemon Polenta Cake: eggs, milk, nuts");
    expect(lines[5]).toBe("Sesame Flatbread: gluten, soya, sesame");
  });

  it("serialize/parse 往返一致", () => {
    const state = {
      matrix: toggleCell(initialMatrix(), "lemon-polenta-cake", "nuts"),
      selected: "lemon-polenta-cake" as const,
    };
    const raw = serialize(state);
    const restored = parse(raw);
    expect(restored).toEqual(state);
    expect(serialize(restored)).toBe(raw);
    const initial = reset();
    expect(parse(serialize(initial))).toEqual(initial);
  });

  it("parse 对非法输入回退初始状态", () => {
    const fallback = reset();
    expect(parse(null)).toEqual(fallback);
    expect(parse("")).toEqual(fallback);
    expect(parse("not-json")).toEqual(fallback);
    expect(parse(JSON.stringify({ version: 2, matrix: {}, selected: "scones" }))).toEqual(fallback);
    expect(parse(JSON.stringify({ version: 1, matrix: {}, selected: "scones" }))).toEqual(fallback);
    const broken = JSON.parse(serialize(fallback));
    broken.matrix.scones.gluten = "yes";
    expect(parse(JSON.stringify(broken))).toEqual(fallback);
    const badSelected = JSON.parse(serialize(fallback));
    badSelected.selected = "unknown-dish";
    expect(parse(JSON.stringify(badSelected))).toEqual(fallback);
  });

  it("reset 恢复初始矩阵与 Scones", () => {
    const changed = {
      matrix: toggleCell(initialMatrix(), "lemon-polenta-cake", "nuts"),
      selected: "lemon-polenta-cake" as const,
    };
    const state = reset();
    expect(state.selected).toBe("scones");
    expect(state.matrix).toEqual(initialMatrix());
    expect(counts(state.matrix).total).toBe(17);
    expect(serialize(state)).not.toBe(serialize(changed));
  });

  it("assets 数据与代码初始矩阵一致：列顺序、菜名与初始计数", () => {
    expect(menu.allergens).toEqual([...ALLERGENS]);
    expect(menu.dishes.map((dish) => dish.id)).toEqual(DISHES.map((dish) => dish.id));
    expect(menu.dishes.map((dish) => dish.name)).toEqual(DISHES.map((dish) => dish.name));
    const matrix = initialMatrix();
    for (const dish of menu.dishes) {
      const dishId = dish.id as keyof typeof matrix;
      const actual = ALLERGENS.filter((allergen) => matrix[dishId][allergen]);
      const expected = ALLERGENS.filter((allergen) => (dish.allergens as string[]).includes(allergen));
      expect(actual).toEqual(expected);
      const codeDish = DISHES.find((entry) => entry.id === dish.id);
      expect(codeDish).toBeDefined();
      expect([...codeDish!.allergens].sort()).toEqual([...dish.allergens].sort());
    }
    const totals = counts(matrix);
    expect(menu.initialCounts.total).toBe(totals.total);
    expect(menu.initialCounts.byAllergen).toEqual(totals.columns);
    expect(menu.initialCounts.rows).toEqual(totals.rows);
  });
});
