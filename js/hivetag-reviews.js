/**
 * Displays the three newest APPROVED customer reviews, and older reviews on expansion.
 * Safe rendering: treats customer-provided text only as text, never HTML.
 */
document.addEventListener("DOMContentLoaded", async () => {
  const latest = document.getElementById("hive-review-latest");
  const extra = document.getElementById("hive-review-extra");
  const older = document.getElementById("hive-review-older");
  const empty = document.getElementById("hive-review-empty");
  if (!latest || !extra || !older || !empty) return;

  // Preserve any testimonials you've previously placed manually in the HTML.
  const manual = [...latest.querySelectorAll(".hive-review")].map((el) => ({
    date: el.getAttribute("data-date") || "",
    element: el,
  }));

  try {
    const response = await fetch("/.netlify/functions/hivetag-reviews", {
      headers: { "accept": "application/json" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Review request failed: ${response.status}`);
    const { reviews = [] } = await response.json();

    const dynamic = reviews.map((review) => {
      const article = document.createElement("article");
      article.className = "hive-review";
      article.setAttribute("data-date", String(review.submittedAt || "").slice(0, 10));
      const quote = document.createElement("p");
      quote.textContent = `“${String(review.review || "")}”`;
      const author = document.createElement("strong");
      author.textContent = String(review.displayName || "HiveTag user");
      article.append(quote, author);
      return { date: String(review.submittedAt || ""), element: article };
    });

    const all = [...manual, ...dynamic].sort((a, b) => b.date.localeCompare(a.date));
    latest.replaceChildren(...all.slice(0, 3).map(x => x.element));
    extra.replaceChildren(...all.slice(3).map(x => x.element));
    older.hidden = all.length <= 3;
    empty.hidden = all.length > 0;
  } catch (error) {
    console.warn("Could not load reviews; keeping manually published reviews", error);
    const all = manual.sort((a, b) => b.date.localeCompare(a.date));
    latest.replaceChildren(...all.slice(0, 3).map(x => x.element));
    extra.replaceChildren(...all.slice(3).map(x => x.element));
    older.hidden = all.length <= 3;
    empty.hidden = all.length > 0;
  }
});
