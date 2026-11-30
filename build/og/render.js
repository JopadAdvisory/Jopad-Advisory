#!/usr/bin/env node
/*
 * Generates the social share images (Open Graph, 1200x630 JPEG) used when a
 * page or article is shared on LinkedIn, WhatsApp, X, etc.
 *
 *   npm run og
 *
 * Writes frontend/images/og/<page>.jpg and frontend/images/og/articles/<slug>.jpg.
 * Run it after publishing a new article (articles without an image use their
 * own photo until then), then commit the new files.
 *
 * Needs Playwright with Chromium, only on the machine running this script
 * (not for the site build):
 *   npm install --no-save playwright && npx playwright install chromium
 * Articles come from the backend API, or ARTICLES_FILE=path.json offline.
 */
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const config = require("../site.config");
const articles = require("../articles");

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "frontend");
const OUT = path.join(SRC, "images", "og");
const fileUrl = (p) => pathToFileURL(path.join(SRC, p)).href;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Site pages: file name -> text and photo on the image.
const PAGES = {
  home: {
    eyebrow: "Legal & regulatory advisory",
    title: "Strategic legal guidance for regulated businesses",
    sub: "Compliance, governance, licensing and regulatory strategy, with practical options and defined next steps.",
    photo: "images/hero-architecture.webp",
  },
  insights: {
    eyebrow: "Insights",
    title: "Legal and regulatory insight for regulated markets",
    sub: "Advisory memoranda on compliance, licensing, governance, data protection and contracts.",
    photo: "images/insights/3.webp",
  },
  testimonials: {
    eyebrow: "Client experiences",
    title: "Trusted by businesses, regulators and industry leaders",
    sub: "Practical legal, compliance and governance advisory for organisations in regulated sectors.",
    photo: "images/about-image.webp",
  },
  solutions: {
    eyebrow: "Solutions",
    title: "Complex regulation, rendered as structured solutions",
    sub: "Six practice areas. One disciplined method, built for regulated environments.",
    photo: "images/insights/2.webp",
  },
  advisory: {
    eyebrow: "Advisory session",
    title: "Schedule an advisory session",
    sub: "30 or 60 minutes by video call, with clear guidance and defined next steps.",
    photo: "images/intake-image.webp",
  },
};

async function main() {
  let playwright;
  try {
    playwright = require("playwright");
  } catch (e) {
    console.error("Playwright is needed for this script:\n  npm install --no-save playwright && npx playwright install chromium");
    process.exit(1);
  }
  const template = fs.readFileSync(path.join(__dirname, "template.html"), "utf8");
  articles.setSiteRoot(SRC);
  const list = await articles.loadArticles(config.apiUrl);

  const jobs = Object.entries(PAGES).map(([name, p]) => ({ file: path.join(OUT, name + ".jpg"), ...p }));
  for (const a of list) {
    jobs.push({
      file: path.join(OUT, "articles", a.slug + ".jpg"),
      eyebrow: a.category.replace(/\s+-\s+/g, " · "),
      title: a.title,
      sub: `${a.dateDisplay} · ${a.readTime}`,
      photo: a.image.replace(/^\//, ""),
    });
  }

  fs.mkdirSync(path.join(OUT, "articles"), { recursive: true });
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const job of jobs) {
    const html = template
      // functions, so "$" in a title is never treated as a replace pattern
      .replace("{{fontUrl}}", () => fileUrl("fonts/inter-latin-wght-normal.woff2"))
      .replace("{{logoUrl}}", () => fileUrl("images/jopad-advisory-optimized.webp"))
      .replace("{{photoUrl}}", () => fileUrl(job.photo))
      .replace("{{eyebrow}}", () => esc(job.eyebrow))
      .replace("{{title}}", () => esc(job.title))
      .replace("{{sub}}", () => esc(job.sub));
    const tmp = path.join(__dirname, ".render.html");
    fs.writeFileSync(tmp, html);
    await page.goto(pathToFileURL(tmp).href, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    // Shrink long titles until the text panel fits.
    await page.evaluate(() => {
      const title = document.getElementById("title");
      const panel = document.querySelector(".text");
      let size = 64;
      while (size > 34 && (panel.scrollHeight > panel.clientHeight + 1 || title.offsetHeight > 300)) {
        size -= 2;
        title.style.fontSize = size + "px";
      }
    });
    await page.screenshot({ path: job.file, type: "jpeg", quality: 86 });
    fs.unlinkSync(tmp);
    console.log("wrote", path.relative(ROOT, job.file));
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
