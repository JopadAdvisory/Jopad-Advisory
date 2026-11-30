/*
 * Insights page: category filters and search.
 * The article cards are already in the page (built by build/articles.js),
 * so this only shows or hides them. Each card carries data-category and a
 * lowercase data-search text (title, summary, category, keywords).
 */
document.addEventListener("DOMContentLoaded", () => {
    const grid = document.querySelector(".insights__grid");
    const cards = Array.from(grid.querySelectorAll(".insight__card"));
    const empty = grid.querySelector(".no-result");
    const status = document.getElementById("insights-status");
    const searchInput = document.getElementById("search");
    const filterButtons = document.querySelectorAll(".btns-container .button");
    let activeFilter = "All";

    function apply() {
        const query = searchInput.value.toLowerCase().trim();
        let shown = 0;
        cards.forEach((card) => {
            const matchesFilter = activeFilter === "All" || card.dataset.category === activeFilter;
            const matchesSearch = !query || card.dataset.search.includes(query);
            card.hidden = !(matchesFilter && matchesSearch);
            if (!card.hidden) shown++;
        });
        empty.hidden = shown > 0;
        status.textContent = `${shown} ${shown === 1 ? "article" : "articles"} shown`;
    }

    filterButtons.forEach((button) => {
        button.addEventListener("click", () => {
            activeFilter = button.dataset.filter;
            filterButtons.forEach((btn) => {
                btn.classList.toggle("active", btn === button);
                btn.setAttribute("aria-pressed", String(btn === button));
            });
            apply();
        });
    });

    searchInput.addEventListener("input", apply);
});
