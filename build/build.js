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
 *   3. Fails (so Vercel keeps the previous deployment) if a page references a
 *      partial or placeholder that doesn't exist.
 */
const fs = require("fs");
const path = require("path");
const config = require("./site.config");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "frontend");
const OUT = path.join(ROOT, "dist");
const PARTIALS = path.join(SRC, "partials");
const SKIP = new Set(["partials", "templates", "package-lock.json"]);

const vars = {
  solutionsHref: config.solutionsPageLive ? "/solutions.html" : "/#solutions",
  solutionsRobots: config.solutionsPageLive ? "index, follow" : "noindex, follow",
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

function processPage(html, where) {
  const out = fillPlaceholders(renderIncludes(html, where), {}, where);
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

function main() {
  const started = Date.now();
  fs.rmSync(OUT, { recursive: true, force: true });
  copyDir(SRC, OUT);
  console.log(`Built dist/ in ${Date.now() - started}ms`);
}

module.exports = { processPage, vars, config, ROOT, SRC, OUT };

if (require.main === module) {
  try {
    main();
  } catch (err) {
    console.error("\nBuild failed:", err.message, "\n");
    process.exit(1);
  }
}
