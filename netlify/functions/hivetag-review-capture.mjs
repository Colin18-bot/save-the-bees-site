/**
 * Collects new, Netlify-verified HiveTag reviews into a private moderation queue.
 * Netlify invokes this automatically for verified Form submissions.
 * This does NOT publish any review until its separate approval action succeeds.
 */
import { randomUUID } from "node:crypto";
import { getStore } from "@netlify/blobs";

export default {
  async formSubmitted(event) {
    // Never write production's shared Blobs store from preview/branch deploys.
    if (process.env.CONTEXT && process.env.CONTEXT !== "production") return;

    const data = event?.data ?? {};
    if (String(data.source ?? "") !== "hivetag-testimonials") return;

    const displayName = String(data["display-name"] ?? "").trim().slice(0, 60);
    const review = String(data.review ?? "").trim().slice(0, 1000);
    const email = String(data.email ?? "").trim().toLowerCase().slice(0, 254);
    const allowedTypes = new Set([
      "Beginner beekeeper", "Hobby beekeeper", "Commercial beekeeper", "Other",
    ]);
    const requestedType = String(data["beekeeper-type"] ?? "").trim();
    const beekeeperType = allowedTypes.has(requestedType) ? requestedType : "";
    const consent = String(data["publish-consent"] ?? "").toLowerCase();

    if (!displayName || !review || !email || consent !== "yes") {
      console.warn("HiveTag review ignored because a required field or publication consent is missing.");
      return;
    }

    const pending = getStore({ name: "hivetag-reviews-pending", consistency: "strong" });
    const submission = {
      id: randomUUID(),
      displayName,
      review,
      beekeeperType,
      email, // PRIVATE: never returned from the public reviews endpoint
      submittedAt: new Date().toISOString(),
    };

    await pending.setJSON(submission.id, submission, { onlyIfNew: true });
    console.log("HiveTag review saved for moderation", { id: submission.id });
  },
};
