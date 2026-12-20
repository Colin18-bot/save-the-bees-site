/** Private moderation API for the HiveTag customer review form. */
import { createHash, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";

function response(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "x-content-type-options": "nosniff",
    },
  });
}

function isAuthorised(request) {
  const correct = process.env.HIVETAG_REVIEWS_ADMIN_KEY ?? "";
  const entered = request.headers.get("x-review-admin-key") ?? "";
  if (correct.length < 32 || entered.length < 32) return false;
  const digest = (value) => createHash("sha256").update(value, "utf8").digest();
  return timingSafeEqual(digest(correct), digest(entered));
}

const validId = (id) => /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id);
const publicReview = (item) => ({
  id: item.id,
  displayName: item.displayName,
  review: item.review,
  beekeeperType: item.beekeeperType || "",
  submittedAt: item.submittedAt,
});

async function items(store) {
  const { blobs } = await store.list();
  const results = await Promise.all(blobs.map(({ key }) => store.get(key, { type: "json" })));
  return results.filter(Boolean).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export default async (request) => {
  // Only the live production site can moderate. Deploy previews cannot modify its shared stores.
  if (process.env.CONTEXT && process.env.CONTEXT !== "production") {
    return response({ error: "Moderation is available only on the live site" }, 403);
  }

  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return response({ error: "Origin not allowed" }, 403);
  if (!isAuthorised(request)) return response({ error: "Incorrect administration key" }, 401);

  const pending = getStore({ name: "hivetag-reviews-pending", consistency: "strong" });
  const approved = getStore({ name: "hivetag-reviews-approved", consistency: "strong" });

  try {
    if (request.method === "GET") {
      const [unreviewed, published] = await Promise.all([items(pending), items(approved)]);
      // email addresses are returned ONLY to authenticated moderation callers.
      return response({ pending: unreviewed, published: published.map(publicReview) });
    }

    if (request.method !== "POST") return response({ error: "Method not allowed" }, 405);
    if (Number(request.headers.get("content-length") || 0) > 4096) {
      return response({ error: "Request too large" }, 413);
    }
    const { action, id } = await request.json();
    if (!validId(id) || !["approve", "reject", "unpublish"].includes(action)) {
      return response({ error: "Invalid action or review ID" }, 400);
    }

    if (action === "unpublish") {
      await approved.delete(id);
      return response({ ok: true });
    }

    const item = await pending.get(id, { type: "json" });
    if (!item) {
      if (action === "approve" && await approved.get(id, { type: "json" })) {
        return response({ ok: true, alreadyApproved: true });
      }
      return response({ error: "Review is no longer in the moderation queue" }, 404);
    }

    if (action === "approve") {
      // Only keep safe public fields. Reviewer email is NEVER published.
      await approved.setJSON(id, {
        ...publicReview(item),
        publishedAt: new Date().toISOString(),
      }, { onlyIfNew: true });
    }
    await pending.delete(id);
    return response({ ok: true });
  } catch (error) {
    console.error("HiveTag review administration failed", error);
    return response({ error: "Could not process review" }, 500);
  }
};
