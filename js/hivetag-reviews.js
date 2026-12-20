/**
 * Displays the three newest APPROVED customer reviews, and older reviews on expansion.
 * Safe rendering: treats customer-provided text only as text, never HTML.
 * Layout: reviewer's display name first, testimonial second, submission date last.
 */
document.addEventListener("DOMContentLoaded", async () => {
  const latest = document.getElementById("hive-review-latest");
  const extra = document.getElementById("hive-review-extra");
  const older = document.getElementById("hive-review-older");
  const empty = document.getElementById("hive-review-empty");
  if (!latest || !extra || !older || !empty) return;

  // Preserve any testimonials previously placed manually in the HTML.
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
      const submittedAt = String(review.submittedAt || "");
      article.setAttribute("data-date", submittedAt.slice(0, 10));

      // Show the reviewer's name above the review text.
      const name = document.createElement("h3");
      name.className = "hive-review-name";
      
      name.textContent = String(review.displayName || "HiveTag reviewer");

      const quote = document.createElement("p");
      quote.textContent = `“${String(review.review || "")}”`;

      article.appendChild(name);

      // Additional context is optional: never make up a customer category.
      const allowedTypes = new Set([
        "Beginner beekeeper", "Hobby beekeeper", "Commercial beekeeper", "Other",
      ]);
      const beekeeperType = String(review.beekeeperType || "");
      if (allowedTypes.has(beekeeperType)) {
        const type = document.createElement("p");
        type.className = "hive-review-type";
        type.textContent = beekeeperType;
        article.appendChild(type);
      }
      article.appendChild(quote);

      // The submission date is known from Netlify; no extra form field is needed.
      const date = new Date(submittedAt);
      if (submittedAt && !Number.isNaN(date.getTime())) {
        const submitted = document.createElement("small");
        submitted.className = "hive-review-date";
        submitted.textContent = `Submitted ${new Intl.DateTimeFormat("en-GB", {
          day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London",
        }).format(date)}`;
        article.appendChild(submitted);
      }

      return { date: submittedAt, element: article };
    });

    const all = [...manual, ...dynamic].sort((a, b) => b.date.localeCompare(a.date));
    latest.replaceChildren(...all.slice(0, 3).map((x) => x.element));
    extra.replaceChildren(...all.slice(3).map((x) => x.element));
    latest.dataset.count = String(Math.min(all.length, 3));
    extra.dataset.count = String(Math.max(0, all.length - 3));
    older.hidden = all.length <= 3;
    empty.hidden = all.length > 0;
  } catch (error) {
    console.warn("Could not load reviews; keeping manually published reviews", error);
    const all = manual.sort((a, b) => b.date.localeCompare(a.date));
    latest.replaceChildren(...all.slice(0, 3).map((x) => x.element));
    extra.replaceChildren(...all.slice(3).map((x) => x.element));
    latest.dataset.count = String(Math.min(all.length, 3));
    extra.dataset.count = String(Math.max(0, all.length - 3));
    older.hidden = all.length <= 3;
    empty.hidden = all.length > 0;
  }
});
