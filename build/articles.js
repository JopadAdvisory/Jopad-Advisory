/*
 * Insights articles for the build: load them from the backend, then render
 *   - one page per article at /insights/<slug>  (frontend/templates/article.html)
 *   - the cards on insights.html                 (<!-- @articles-grid -->)
 *   - sitemap.xml entries
 *
 * Data source: GET <apiUrl>/api/articles. Render's free tier can take a
 * minute to wake up, so it retries; if the API still can't be reached the
 * build fails and Vercel keeps serving the previous deployment.
 * For local/offline builds: ARTICLES_FILE=path/to/articles.json npm run build
 */
const fs = require("fs");
const path = require("path");

// frontend/ folder, used to find card-sized image versions (e.g. 1-960.webp).
let siteRoot = null;
function setSiteRoot(dir) { siteRoot = dir; }

// Smaller card image if one exists next to the original: images/insights/1.webp
// -> images/insights/1-960.webp. New images without one just use the original.
function cardImage(image) {
  const thumb = image.replace(/(\.[a-z]+)$/i, "-960$1");
  if (siteRoot && thumb !== image && fs.existsSync(path.join(siteRoot, thumb))) {
    return { src: thumb, srcset: `${thumb} 960w, ${image} 1600w` };
  }
  return { src: image, srcset: "" };
}

// ---------- loading ----------
async function loadArticles(apiUrl) {
  if (process.env.ARTICLES_FILE) {
    return validate(JSON.parse(fs.readFileSync(process.env.ARTICLES_FILE, "utf8")), process.env.ARTICLES_FILE);
  }
  const url = `${apiUrl}/api/articles`;
  const attempts = 6;
  let lastError;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(45000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return validate(await res.json(), url);
    } catch (err) {
      lastError = err;
      console.warn(`Articles: attempt ${i}/${attempts} failed (${err.message})${i < attempts ? ", retrying in 10s" : ""}`);
      if (i < attempts) await new Promise((r) => setTimeout(r, 10000));
    }
  }
  throw new Error(`Could not load articles from ${url}: ${lastError && lastError.message}`);
}

function validate(list, source) {
  if (!Array.isArray(list)) throw new Error(`Articles from ${source} are not a list`);
  const seen = new Set();
  return list.map((a, i) => {
    for (const key of ["slug", "title", "content"]) {
      if (!a || typeof a[key] !== "string" || !a[key].trim()) throw new Error(`Article #${i + 1} from ${source} has no ${key}`);
    }
    // The slug becomes a file name and URL, so only allow safe characters.
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)) throw new Error(`Article slug "${a.slug}" must be lowercase letters, numbers and dashes`);
    if (seen.has(a.slug)) throw new Error(`Duplicate article slug "${a.slug}"`);
    seen.add(a.slug);
    return normalize(a);
  });
}

// Stored paths still start with /frontend (the old site layout).
const sitePath = (p) => (p ? String(p).replace(/^\/frontend(?=\/)/, "") : "");

function normalize(a) {
  const published = new Date(a.publishedAt || a.createdAt || Date.now());
  const modified = new Date(a.updatedAt || a.publishedAt || a.createdAt || Date.now());
  return {
    slug: a.slug,
    title: a.title.trim(),
    category: (a.category || "").trim(),
    summary: (a.summary || "").trim(),
    content: a.content,
    image: sitePath((a.images && a.images[0]) || "/images/preview.jpg"),
    pdfUrl: encodeURI(sitePath(a.pdfUrl)),
    keywords: Array.isArray(a.keywords) ? a.keywords : [],
    published,
    modified,
    dateDisplay: published.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" }),
    readTime: readTime(a.content),
  };
}

function readTime(html) {
  const words = html.replace(/<[^>]*>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 180))} min read`;
}

// ---------- html helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const ICON_CALENDAR = '<svg class="insight__ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" aria-hidden="true"><path d="M216 64C229.3 64 240 74.7 240 88L240 128L400 128L400 88C400 74.7 410.7 64 424 64C437.3 64 448 74.7 448 88L448 128L480 128C515.3 128 544 156.7 544 192L544 480C544 515.3 515.3 544 480 544L160 544C124.7 544 96 515.3 96 480L96 192C96 156.7 124.7 128 160 128L192 128L192 88C192 74.7 202.7 64 216 64zM216 176L160 176C151.2 176 144 183.2 144 192L144 240L496 240L496 192C496 183.2 488.8 176 480 176L216 176zM144 288L144 480C144 488.8 151.2 496 160 496L480 496C488.8 496 496 488.8 496 480L496 288L144 288z"/></svg>';
const ICON_DOWNLOAD = '<svg class="download-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" aria-hidden="true"><path d="M352 96C352 78.3 337.7 64 320 64C302.3 64 288 78.3 288 96L288 306.7L246.6 265.3C234.1 252.8 213.8 252.8 201.3 265.3C188.8 277.8 188.8 298.1 201.3 310.6L297.3 406.6C309.8 419.1 330.1 419.1 342.6 406.6L438.6 310.6C451.1 298.1 451.1 277.8 438.6 265.3C426.1 252.8 405.8 252.8 393.3 265.3L352 306.7L352 96zM160 384C124.7 384 96 412.7 96 448L96 480C96 515.3 124.7 544 160 544L480 544C515.3 544 544 515.3 544 480L544 448C544 412.7 515.3 384 480 384L433.1 384L376.5 440.6C345.3 471.8 294.6 471.8 263.4 440.6L206.9 384L160 384zM464 440C477.3 440 488 450.7 488 464C488 477.3 477.3 488 464 488C450.7 488 440 477.3 440 464C440 450.7 450.7 440 464 440z"/></svg>';

const articlePath = (a) => `/insights/${a.slug}`;

/*
 * One insight card, used on insights.html and in "More Insights".
 * The title link stretches over the whole card (see .insight__link in
 * insights.css), so the card is clickable without nesting links.
 */
function insightCard(a, { extraClass = "", eager = false } = {}) {
  const img = cardImage(a.image);
  const search = [a.title, a.summary, a.category, ...a.keywords].join(" ").toLowerCase();
  const pdf = a.pdfUrl
    ? `
        <a href="${esc(a.pdfUrl)}" target="_blank" rel="noopener" class="nav__link nav__link--button btn--ghost" download>
          ${ICON_DOWNLOAD}
          <span>Download PDF<span class="sr-only">: ${esc(a.title)}</span></span>
        </a>`
    : "";
  return `
<article class="insight__card solutions-grid__card${extraClass ? " " + extraClass : ""}" data-category="${esc(a.category)}" data-search="${esc(search)}">
  <div class="insight__img">
    <img class="img" ${eager ? "" : 'loading="lazy" '}decoding="async" src="${esc(img.src)}"${img.srcset ? ` srcset="${esc(img.srcset)}" sizes="(min-width: 1024px) 360px, (min-width: 700px) 50vw, 100vw"` : ""} alt="" />
  </div>
  <div class="insight__body">
    <div class="insight__header">
      <p class="insight__category solutions-grid__card-text">${esc(a.category)}</p>
      <span class="solutions-grid__card-text date">
        ${ICON_CALENDAR}
        <time datetime="${a.published.toISOString().slice(0, 10)}">${esc(a.dateDisplay)}</time>
      </span>
    </div>
    <div class="insight__content">
      <h3 class="insight__title"><a class="insight__link" href="${articlePath(a)}">${esc(a.title)}</a></h3>
      <p class="insight__summary solutions-grid__card-text">${esc(a.summary)}</p>
      <div class="insight__actions">
        <a href="${articlePath(a)}" class="nav__link read-btn" tabindex="-1" aria-hidden="true">Read More →</a>${pdf}
      </div>
    </div>
  </div>
</article>`.trim();
}

// ---------- pages ----------
function articleJsonLd(a, siteUrl) {
  const url = siteUrl + articlePath(a);
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: a.title,
      description: a.summary,
      image: [siteUrl + a.image],
      datePublished: a.published.toISOString(),
      dateModified: a.modified.toISOString(),
      articleSection: a.category,
      keywords: a.keywords.join(", "),
      mainEntityOfPage: url,
      url,
      author: { "@type": "Organization", "@id": `${siteUrl}/#organization`, name: "Jogos Partners & Advisory (LP)" },
      publisher: { "@type": "Organization", "@id": `${siteUrl}/#organization`, name: "Jogos Partners & Advisory (LP)", logo: { "@type": "ImageObject", url: `${siteUrl}/images/jopad-advisory-optimized.png` } },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
        { "@type": "ListItem", position: 2, name: "Insights", item: `${siteUrl}/insights.html` },
        { "@type": "ListItem", position: 3, name: a.title, item: url },
      ],
    },
  ];
  // "<" escaped so article text can never close the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function fillTemplate(template, values, where) {
  return template.replace(/\[\[([\w]+)\]\]/g, (m, key) => {
    if (!(key in values)) throw new Error(`Unknown placeholder ${m} in ${where}`);
    return values[key];
  });
}

// Share image: the generated card (images/og/articles/<slug>.jpg, made with
// "npm run og") when it exists, otherwise the article's own photo.
function ogImageFor(a) {
  const generated = `/images/og/articles/${a.slug}.jpg`;
  if (siteRoot && fs.existsSync(path.join(siteRoot, generated))) return { src: generated, width: 1200, height: 630 };
  return { src: a.image, width: 1600, height: 896 };
}

/** Render the page for one article. `pageTemplate` already has its includes. */
function renderArticlePage(pageTemplate, a, all, siteUrl) {
  const og = ogImageFor(a);
  const others = all.filter((o) => o.slug !== a.slug).slice(0, 5);
  return fillTemplate(
    pageTemplate,
    {
      title: esc(a.title),
      description: esc(a.summary || a.title),
      url: esc(siteUrl + articlePath(a)),
      image: esc(a.image),
      ogImage: esc(siteUrl + og.src),
      ogImageWidth: String(og.width),
      ogImageHeight: String(og.height),
      category: esc(a.category),
      datePublished: a.published.toISOString().slice(0, 10),
      dateModified: a.modified.toISOString().slice(0, 10),
      dateDisplay: esc(a.dateDisplay),
      readTime: esc(a.readTime),
      pdfUrl: esc(a.pdfUrl),
      content: a.content, // authored HTML from the CMS/database
      moreCards: others.map((o) => insightCard(o, { extraClass: "carousel__slide" })).join("\n"),
      jsonLd: articleJsonLd(a, siteUrl),
    },
    `article ${a.slug}`
  );
}

function renderGrid(all) {
  // The first card is visible straight away, so don't lazy-load it.
  return all.map((a, i) => insightCard(a, { eager: i < 1 })).join("\n");
}

module.exports = { loadArticles, renderArticlePage, renderGrid, articlePath, esc, setSiteRoot };
