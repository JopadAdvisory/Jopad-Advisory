/*
 * Site-wide settings used by the build (build/build.js).
 * Change a value here, commit, and Vercel rebuilds every page with it.
 */
module.exports = {
  siteUrl: "https://jopadconsulting.com",

  // The Solutions page is still being developed, so "Solutions" links go to
  // the solutions section on the home page and solutions.html is kept out of
  // search results. When the page is ready, set this to true: nav/footer
  // links switch to /solutions.html and it is added to the sitemap.
  solutionsPageLive: false,

  // Backend that serves the Insights articles (read at build time).
  apiUrl: "https://jopad-backend.onrender.com",
};
