#!/usr/bin/env node
/*
 * JOPAD site build: plain Node, no dependencies.
 *
 *   npm run build      -> writes the finished site to dist/
 *   npm run preview    -> build, then serve dist/ on http://localhost:5050
 *
 * What it does:
 *   1. Copies everything in frontend/ to dist/ (except partials/ and templates/).
 *   2. In every .html page, replaces include markers with the shared partials:
 *        <!-- @include head -->
 *        <!-- @include nav active="insights" -->
 *        <!-- @include footer -->
 *      Edit frontend/partials/*.html once and every page gets the change.
 *   3. Builds the Insights articles (build/articles.js): one page per article
 *      at /insights/<slug> from frontend/templates/article.html, the cards on
 *      insights.html (<!-- @articles-grid -->), and sitemap.xml.
 *   4. Fails (so Vercel keeps the previous deployment) if a page references a
 *      partial or placeholder that doesn't exist, or articles can't be loaded.
 */
const fs = require("fs");
const path = require("path");
const config = require("./site.config");
const articles = require("./articles");
const solutions = require("./solutions");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "frontend");
const OUT = path.join(ROOT, "dist");
const PARTIALS = path.join(SRC, "partials");
const SKIP = new Set(["partials", "templates", "data", "package-lock.json", "sitemap.xml"]);

const vars = {
  solutionsHref: config.solutionsPageLive ? "/solutions.html" : "/#solutions",
  solutionsRobots: config.solutionsPageLive ? "index, follow" : "noindex, follow",
  siteUrl: config.siteUrl,
};

// ---------- partials ----------
const partialCache = new Map();
function readPartial(name) {
  if (!partialCache.has(name)) {
    const file = path.join(PARTIALS, name + ".html");
    if (!fs.existsSync(file)) throw new Error(`Unknown partial "${name}" (expected ${path.relative(ROOT, file)})`);
    partialCache.set(name, fs.readFileSync(file, "utf8").replace(/\s+$/, ""));
  }
  return partialCache.get(name);
}

function fillPlaceholders(text, attrs, where) {
  return text.replace(/\{\{\s*([\w-]+)(?::([\w-]+))?\s*\}\}/g, (match, key, arg) => {
    if (key === "current") return attrs.active === arg ? ' aria-current="page"' : "";
    if (key in vars) return vars[key];
    if (key in attrs) return attrs[key];
    throw new Error(`Unknown placeholder ${match} in ${where}`);
  });
}

const INCLUDE = /^([ \t]*)<!--\s*@include\s+([\w-]+)((?:\s+[\w-]+="[^"]*")*)\s*-->[ \t]*$/gm;

function renderIncludes(html, where) {
  return html.replace(INCLUDE, (_, indent, name, rawAttrs) => {
    const attrs = {};
    rawAttrs.replace(/([\w-]+)="([^"]*)"/g, (__, k, v) => { attrs[k] = v; });
    const body = fillPlaceholders(readPartial(name), attrs, `partials/${name}.html (included by ${where})`);
    return body.split("\n").map((line) => (line ? indent + line : line)).join("\n");
  });
}

let articleList = [];
let renderers = {};

function processPage(html, where) {
  let out = fillPlaceholders(renderIncludes(html, where), {}, where);
  out = out.replace(/^[ \t]*<!--\s*@articles-grid\s*-->[ \t]*$/m, () => articles.renderGrid(articleList));
  // Content sections rendered from data files, e.g. <!-- @render solutions-faq -->
  out = out.replace(/<!--\s*@render\s+([\w-]+)\s*-->/g, (m, name) => {
    if (!renderers[name]) throw new Error(`Unknown renderer "${name}" in ${where}`);
    return renderers[name]();
  });
  const leftover = out.match(/<!--\s*@include[^>]*-->|\{\{[^}]*\}\}/);
  if (leftover) throw new Error(`Unprocessed marker in ${where}: ${leftover[0]}`);
  return out;
}

// ---------- copy ----------
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest);
    else if (entry.name.endsWith(".html")) {
      fs.writeFileSync(dest, processPage(fs.readFileSync(src, "utf8"), path.relative(ROOT, src)));
    } else fs.copyFileSync(src, dest);
  }
}

// ---------- articles + sitemap ----------
function buildArticles() {
  const template = processPage(fs.readFileSync(path.join(SRC, "templates", "article.html"), "utf8"), "frontend/templates/article.html");
  const dir = path.join(OUT, "insights");
  fs.mkdirSync(dir, { recursive: true });
  for (const a of articleList) {
    fs.writeFileSync(path.join(dir, a.slug + ".html"), articles.renderArticlePage(template, a, articleList, config.siteUrl));
  }
}

function writeSitemap() {
  const pages = [
    { loc: "/", priority: "1.0", changefreq: "monthly" },
    { loc: "/insights.html", priority: "0.8", changefreq: "weekly" },
    { loc: "/testimonials.html", priority: "0.7", changefreq: "monthly" },
    { loc: "/advisorySession.html", priority: "0.8", changefreq: "monthly" },
  ];
  if (config.solutionsPageLive) pages.push({ loc: "/solutions.html", priority: "0.8", changefreq: "monthly" });
  for (const a of articleList) {
    pages.push({ loc: articles.articlePath(a), priority: "0.7", changefreq: "yearly", lastmod: a.modified.toISOString().slice(0, 10) });
  }
  const urls = pages.map((p) => [
    "  <url>",
    `    <loc>${config.siteUrl}${p.loc}</loc>`,
    p.lastmod ? `    <lastmod>${p.lastmod}</lastmod>` : null,
    `    <changefreq>${p.changefreq}</changefreq>`,
    `    <priority>${p.priority}</priority>`,
    "  </url>",
  ].filter(Boolean).join("\n"));
  fs.writeFileSync(path.join(OUT, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
}

async function main() {
  const started = Date.now();
  articleList = await articles.loadArticles(config.apiUrl);
  renderers = solutions.load(SRC);
  articles.setSiteRoot(SRC);
  fs.rmSync(OUT, { recursive: true, force: true });
  copyDir(SRC, OUT);
  buildArticles();
  writeSitemap();
  console.log(`Built dist/ with ${articleList.length} articles in ${Date.now() - started}ms`);
}

module.exports = { processPage, vars, config, ROOT, SRC, OUT };

if (require.main === module) {
  main().catch((err) => {
    console.error("\nBuild failed:", err.message, "\n");
    process.exit(1);
  });
}
