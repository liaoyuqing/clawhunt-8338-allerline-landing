// Pure HTML templates for the Allerline landing page.
//
// This module has no DOM dependency: it turns the design/copy/data assets into HTML strings.
// The same templates are used twice:
//   1. at build time — vite.config.ts injects the rendered page into index.html (static first paint);
//   2. in the browser — src/app.ts renders the same markup when the page is not prerendered.
import copy from "../../assets/copy.json";
import plans from "../../assets/plans.json";
import stories from "../../assets/stories.json";
import {
  ALLERGENS,
  DISHES,
  counts,
  dishDetail,
  exportSummary,
} from "./matrix";
import type { Allergen, DishBadges, DishId, MatrixState } from "./matrix";

export interface PageIcons {
  sync: string;
  clock: string;
  shield: string;
  logo: string;
}

export function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const ARROW = esc(copy.icons.arrow);
const CHECK = esc(copy.icons.check);
const DASH = esc(copy.icons.dash);
const CROSS = esc(copy.icons.contains);
const FREE = esc(copy.icons.free);

function iconTile(icons: PageIcons, name: keyof PageIcons): string {
  return '<span class="icon-tile" aria-hidden="true">' + (icons[name] ?? "") + "</span>";
}

function sectionHead(eyebrow: string, title: string, lead: string, id: string): string {
  return (
    '<div class="section-head">' +
    '<p class="eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span>' + esc(eyebrow) + "</p>" +
    '<h2 class="section-title" id="' + esc(id) + '">' + esc(title) + "</h2>" +
    (lead ? '<p class="section-lead">' + esc(lead) + "</p>" : "") +
    "</div>"
  );
}

function brand(icons: PageIcons): string {
  return (
    '<a class="brand" href="#top">' +
    '<span class="brand-mark" aria-hidden="true">' + icons.logo + "</span>" +
    '<span class="brand-text"><span class="brand-name">' + esc(copy.brand.name) + "</span>" +
    '<span class="brand-tagline">' + esc(copy.brand.tagline) + "</span></span></a>"
  );
}

export function detailContainsText(contains: Allergen[]): string {
  return contains.length > 0 ? copy.matrix.detailIntro + contains.join("、") : copy.matrix.detailNone;
}

export type BadgeKey = "glutenFree" | "dairyFree" | "nutFree";

export const BADGES: Array<[BadgeKey, string]> = [
  ["glutenFree", "gluten-free"],
  ["dairyFree", "dairy-free"],
  ["nutFree", "nut-free"],
];

function badge(key: BadgeKey, dataName: string, badges: DishBadges): string {
  const pass = badges[key];
  return (
    '<span class="badge ' + (pass ? "badge--pass" : "badge--fail") + '" data-badge="' + dataName +
    '" data-pass="' + String(pass) + '">' + esc(copy.matrix.badgeLabels[key]) +
    '<span class="badge-symbol">' + (pass ? FREE : CROSS) + "</span></span>"
  );
}

export function headerHtml(icons: PageIcons): string {
  return (
    '<header class="site-header"><div class="wrap header-inner">' +
    brand(icons) +
    '<nav class="site-nav" aria-label="页面导航">' +
    copy.nav.map((item) => '<a href="' + esc(item.href) + '">' + esc(item.label) + "</a>").join("") +
    "</nav>" +
    '<a class="btn btn--primary btn--small" href="' + esc(copy.headerCta.href) + '">' + esc(copy.headerCta.label) + "</a>" +
    "</div></header>"
  );
}

export function heroHtml(): string {
  const card = copy.hero.card;
  return (
    '<section class="hero" id="top" aria-labelledby="hero-title"><div class="wrap hero-grid">' +
    '<div class="hero-copy">' +
    '<p class="eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span>' + esc(copy.hero.eyebrow) + "</p>" +
    '<h1 class="hero-title" id="hero-title">' +
    copy.hero.titleLines
      .map((line, index) =>
        '<span class="' + (index === copy.hero.titleLines.length - 1 ? "title-line title-line--accent" : "title-line") + '">' + esc(line) + "</span>",
      )
      .join("") +
    "</h1>" +
    '<p class="lead">' + esc(copy.hero.lead) + "</p>" +
    '<div class="hero-actions">' +
    '<a class="btn btn--primary" href="' + esc(copy.hero.primary.href) + '">' + esc(copy.hero.primary.label) +
    '<span class="btn-arrow" aria-hidden="true">' + ARROW + "</span></a>" +
    '<a class="link-arrow" href="' + esc(copy.hero.secondary.href) + '">' + esc(copy.hero.secondary.label) +
    '<span class="btn-arrow" aria-hidden="true">' + ARROW + "</span></a>" +
    "</div>" +
    '<p class="hero-note"><span class="tick" aria-hidden="true">' + CHECK + "</span>" + esc(copy.hero.note) + "</p>" +
    '<dl class="hero-stats">' +
    copy.hero.stats
      .map((stat) => '<div class="stat"><dt class="stat-label">' + esc(stat.label) + '</dt><dd class="stat-value">' + esc(stat.value) + "</dd></div>")
      .join("") +
    "</dl></div>" +
    '<div class="hero-visual" aria-hidden="true">' +
    '<div class="menu-card"><div class="menu-card-head"><p class="menu-card-title">' + esc(card.title) + "</p>" +
    '<p class="menu-card-status"><span class="status-dot"></span>' + esc(card.status) + "</p></div>" +
    '<ul class="menu-rows">' +
    card.rows
      .map(
        (row) =>
          '<li class="menu-row"><span class="menu-dish">' + esc(row.dish) + '</span><span class="menu-tags">' +
          row.tags.map((tag) => '<span class="tag">' + esc(tag) + "</span>").join("") +
          '</span><span class="menu-free"><span class="free-mark">' + FREE + "</span>" + esc(row.badge) + "</span></li>",
      )
      .join("") +
    "</ul>" +
    '<p class="menu-card-foot">' + esc(card.foot) + "</p></div>" +
    '<div class="hero-chip"><span class="chip-icon">' + CHECK + "</span>" + esc(card.chip) + "</div>" +
    "</div></div></section>"
  );
}

export function featuresHtml(icons: PageIcons): string {
  return (
    '<section class="section" id="features" aria-labelledby="features-title"><div class="wrap">' +
    sectionHead(copy.features.eyebrow, copy.features.title, copy.features.lead, "features-title") +
    '<div class="cards cards--features">' +
    copy.features.items
      .map(
        (item) =>
          '<article class="card feature-card">' + iconTile(icons, item.icon as keyof PageIcons) +
          '<h3 class="card-title">' + esc(item.title) + "</h3>" +
          '<p class="card-body">' + esc(item.body) + "</p></article>",
      )
      .join("") +
    "</div></div></section>"
  );
}

function cellHtml(dishId: DishId, dishLabel: string, allergen: Allergen, on: boolean): string {
  return (
    '<button type="button" class="cell ' + (on ? "cell--on" : "cell--off") + '" data-cell="true" data-dish="' + dishId +
    '" data-allergen="' + allergen + '" aria-pressed="' + String(on) + '" aria-label="' +
    esc(dishLabel + " 含 " + allergen + "，当前：" + (on ? "含" : "不含")) + '">' + (on ? CHECK : DASH) + "</button>"
  );
}

export function matrixShellHtml(state: MatrixState): string {
  const detailNow = dishDetail(state.matrix, state.selected);
  const summaryNow = exportSummary(state.matrix);
  const badges = BADGES.map(([key, dataName]) => badge(key, dataName, detailNow.badges)).join("");
  return (
    '<section class="section band-warm" id="matrix" aria-labelledby="matrix-title"><div class="wrap">' +
    sectionHead(copy.matrix.eyebrow, copy.matrix.title, copy.matrix.lead, "matrix-title") +
    '<div class="matrix-panel">' +
    '<div class="panel-head"><h3 class="panel-title">' + esc(copy.matrix.panelTitle) + '</h3><p class="panel-hint">' + esc(copy.matrix.panelHint) + "</p></div>" +
    '<div class="panel-bar">' +
    '<div class="detail" data-testid="dish-detail" aria-live="polite">' +
    '<p class="detail-label">' + esc(copy.matrix.selectedLabel) + "</p>" +
    '<p class="detail-dish" data-testid="detail-dish">' + esc(detailNow.name) + "</p>" +
    '<p class="detail-contains" data-testid="detail-contains">' + esc(detailContainsText(detailNow.contains)) + "</p>" +
    '<div class="badges">' + badges + "</div></div>" +
    '<div class="panel-actions">' +
    '<div class="action"><button type="button" class="btn btn--primary" data-action="export" aria-describedby="export-hint">' +
    esc(copy.matrix.exportLabel) + '</button><p class="action-hint" id="export-hint">' + esc(copy.matrix.exportHint) + "</p></div>" +
    '<div class="action"><button type="button" class="btn btn--ghost" data-action="reset" aria-describedby="reset-hint">' +
    esc(copy.matrix.resetLabel) + '</button><p class="action-hint" id="reset-hint">' + esc(copy.matrix.resetHint) + "</p></div>" +
    "</div></div>" +
    '<div class="matrix-scroll" data-testid="matrix-scroll" tabindex="0" role="region" aria-label="' + esc(copy.matrix.tableScrollLabel) + '">' +
    '<table class="matrix-table" data-testid="matrix"><caption class="sr-only">' + esc(copy.matrix.tableCaption) + "</caption>" +
    '<thead data-slot="thead"></thead><tbody data-slot="tbody"></tbody><tfoot data-slot="tfoot"></tfoot></table></div>' +
    '<p class="legend">' + esc(copy.matrix.legend) + "</p>" +
    '<div class="summary" data-testid="summary-wrap" hidden><p class="summary-label">' + esc(copy.matrix.summaryLabel) + "</p>" +
    '<pre class="summary-pre" data-testid="summary" tabindex="0" aria-label="' + esc(copy.matrix.summaryLabel) + '">' + esc(summaryNow) + "</pre></div>" +
    "</div></div></section>"
  );
}

export function matrixHeadRowHtml(state: MatrixState): string {
  const totalsNow = counts(state.matrix);
  const headCells = ALLERGENS.map(
    (allergen) =>
      '<th scope="col" data-allergen-col="' + allergen + '"><span class="allergen-name">' + allergen +
      '</span><span class="col-count" data-col-count="' + allergen + '">' + totalsNow.columns[allergen] + "</span></th>",
  ).join("");
  return (
    "<tr>" +
    '<th scope="col" class="col-dish">' + esc(copy.matrix.panelTitle) + "</th>" + headCells +
    '<th scope="col" class="col-total">' + esc(copy.matrix.rowTotalLabel) + "</th></tr>"
  );
}

export function matrixRowHtml(state: MatrixState, dish: (typeof DISHES)[number]): string {
  const totalsNow = counts(state.matrix);
  const cells = ALLERGENS.map((allergen) => '<td class="cell-td">' + cellHtml(dish.id, dish.name, allergen, state.matrix[dish.id][allergen]) + "</td>").join("");
  return (
    '<tr data-dish="' + dish.id + '" data-selected="' + String(state.selected === dish.id) + '">' +
    '<th scope="row" class="row-head"><button type="button" class="dish-btn" data-dish-select="' + dish.id +
    '" aria-pressed="' + String(state.selected === dish.id) + '">' + esc(dish.name) + "</button></th>" +
    cells +
    '<td class="row-total"><span class="row-count" data-row-count="' + dish.id + '">' + totalsNow.rows[dish.id] + "</span></td></tr>"
  );
}

export function matrixFootHtml(state: MatrixState): string {
  const totalsNow = counts(state.matrix);
  return (
    "<tr>" +
    '<th scope="row" colspan="' + (ALLERGENS.length + 1) + '" class="foot-label">' + esc(copy.matrix.totalLabel) +
    '</th><td class="foot-total"><span class="grand-total" data-total="matrix">' + totalsNow.total + "</span></td></tr>"
  );
}

export function pricingHtml(): string {
  const planCards = plans.plans
    .map((plan) => {
      const featured = plan.highlighted;
      const features = plan.features
        .map((feature) => '<li><span class="feature-check" aria-hidden="true">' + CHECK + "</span>" + esc(feature) + "</li>")
        .join("");
      return (
        '<article class="' + (featured ? "plan plan--featured" : "plan") + '" data-plan="' + plan.id + '">' +
        '<div class="plan-head"><h3 class="plan-name">' + esc(plan.name) + "</h3>" +
        (featured ? '<span class="plan-badge">' + esc(copy.pricing.badgePopular) + "</span>" : "") + "</div>" +
        '<p class="plan-tagline">' + esc(plan.tagline) + "</p>" +
        '<p class="plan-price"><span class="price-value">' + esc(plan.price) + '</span><span class="price-cadence">' + esc(plan.cadence) + "</p>" +
        '<ul class="plan-features">' + features + "</ul>" +
        '<a class="btn ' + (featured ? "btn--gold" : "btn--secondary") + ' plan-cta" href="' + esc(copy.pricing.ctaHref) +
        '" aria-label="' + esc(plan.cta + " · " + plan.name) + '">' + esc(plan.cta) + "</a></article>"
      );
    })
    .join("");
  return (
    '<section class="section" id="pricing" aria-labelledby="pricing-title"><div class="wrap">' +
    sectionHead(copy.pricing.eyebrow, copy.pricing.title, copy.pricing.lead, "pricing-title") +
    '<div class="cards cards--plans">' + planCards + "</div>" +
    '<p class="pricing-note">' + esc(copy.pricing.note) + "</p></div></section>"
  );
}

export function storiesHtml(): string {
  const cards = stories.stories
    .map(
      (story) =>
        '<figure class="story" data-story="' + story.id + '">' +
        '<blockquote class="story-quote"><span class="quote-mark" aria-hidden="true">“</span>' + esc(story.quote) + "</blockquote>" +
        '<figcaption class="story-source"><span class="story-name">' + esc(story.source) + "</span>" +
        '<span class="story-role">' + esc(story.role + " · " + story.city) + "</span></figcaption></figure>",
    )
    .join("");
  return (
    '<section class="section band-forest" id="stories" aria-labelledby="stories-title"><div class="wrap">' +
    sectionHead(copy.stories.eyebrow, copy.stories.title, "", "stories-title") +
    '<p class="section-note">' + esc(copy.stories.note) + "</p>" +
    '<div class="cards cards--stories">' + cards + "</div></div></section>"
  );
}

export function ctaHtml(): string {
  return (
    '<section class="section section--cta" id="cta" aria-labelledby="cta-title"><div class="wrap"><div class="cta-panel">' +
    '<h2 class="cta-title" id="cta-title">' + esc(copy.cta.title) + "</h2>" +
    '<p class="cta-lead">' + esc(copy.cta.lead) + "</p>" +
    '<div class="hero-actions cta-actions">' +
    '<a class="btn btn--gold" href="' + esc(copy.cta.primary.href) + '">' + esc(copy.cta.primary.label) +
    '<span class="btn-arrow" aria-hidden="true">' + ARROW + "</span></a>" +
    '<a class="btn btn--outline-light" href="' + esc(copy.cta.secondary.href) + '">' + esc(copy.cta.secondary.label) + "</a></div>" +
    '<p class="cta-note">' + esc(copy.cta.note) + "</p></div></div></section>"
  );
}

export function footerHtml(icons: PageIcons): string {
  return (
    '<footer class="site-footer"><div class="wrap footer-grid">' +
    '<div class="footer-brand">' + brand(icons) +
    '<p class="footer-tagline">' + esc(copy.footer.tagline) + "</p>" +
    '<p class="footer-note">' + esc(copy.footer.note) + "</p></div>" +
    '<nav class="footer-nav" aria-label="' + esc(copy.footer.navTitle) + '"><p class="footer-nav-title">' + esc(copy.footer.navTitle) + "</p><ul>" +
    copy.nav.map((item) => '<li><a href="' + esc(item.href) + '">' + esc(item.label) + "</a></li>").join("") +
    "</ul></nav>" +
    '<div class="footer-meta"><p>' + esc(copy.footer.license) + "</p><p>" + esc(copy.footer.copyright) + "</p></div>" +
    "</div></footer>"
  );
}

/** Full page markup, used at build time and as the browser-side fallback. */
export function renderPage(state: MatrixState, icons: PageIcons): string {
  return (
    '<a class="skip-link" href="#main">' + esc(copy.skip) + "</a>" +
    headerHtml(icons) +
    '<main id="main">' + heroHtml() + featuresHtml(icons) + matrixShellHtml(state) + pricingHtml() + storiesHtml() + ctaHtml() + "</main>" +
    footerHtml(icons)
  );
}