/** Public, read-only list of APPROVED HiveTag reviews. */
import { getStore } from "@netlify/blobs";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=30, stale-while-revalidate=30",
    "x-content-type-options": "nosniff",
  },
});

export default async (request) => {
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);

  try {
    const store = getStore({ name: "hivetag-reviews-approved", consistency: "strong" });
    const { blobs } = await store.list();
    const reviews = await Promise.all(blobs.map(async ({ key }) => {
      const review = await store.get(key, { type: "json" });
      if (!review) return null;
      // Whitelist fields: never send email addresses or internal notes to the public.
      return {
        id: String(review.id ?? key),
        displayName: String(review.displayName ?? "").slice(0, 60),
        review: String(review.review ?? "").slice(0, 1000),
        beekeeperType: [
          "Beginner beekeeper", "Hobby beekeeper", "Commercial beekeeper", "Other",
        ].includes(review.beekeeperType) ? review.beekeeperType : "",
        submittedAt: String(review.submittedAt ?? ""),
      };
    }));

    return json({ reviews: reviews.filter(Boolean).sort((a, b) =>
      b.submittedAt.localeCompare(a.submittedAt)) });
  } catch (error) {
    console.error("Could not load public HiveTag reviews", error);
    return json({ error: "Reviews are temporarily unavailable" }, 503);
  }
};
