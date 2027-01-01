# HiveTag production Brevo sync — review candidate, 1 January 2027

**Not deployed. Do not merge or execute as a live integration.** This folder contains production-specific policy modules, a worker adapter, inactive installation SQL, separate activation/scheduling SQL, a transactional fixture rehearsal and tests. Nothing has been deployed or placed in an active migration path. See ROLLOUT.md for approval gates and verification. The staging rehearsal remains separate. Main and staging deployment branches must remain untouched until separately approved.

## Configuration and scope

- Supabase: Hive Tag Members (project uihngfpmoasnofyrvpmw).
- Brevo: HiveTag Free #3, HiveTag Premium #4. Staging #11/#12 and download automation list #8 are outside scope.
- A dedicated new secret `BREVO_HIVETAG_SYNC_API_KEY` with contact read/write only; leave the existing transactional `BREVO_API_KEY` unchanged. Never paste secrets into chat, repository or logs.
- Strict configuration checks require the exact project and list IDs. Default mode is audit; a separate write flag and a fresh authoritative authorization check are required per mutation.
- Do not change the frontend, Stripe, existing account deletion flow, welcome/password templates, marketing campaigns, or unrelated Brevo lists. Existing consent entry points remain independent of Brevo outages.
- Read-only production query at preparation: 36 affirmative v1 consent records; 34 confirmed matching active accounts (26 Free, 8 Premium); 2 unconfirmed. No actual provider reads for these members have been performed as part of this review.

## Modules and verification

- production-policy.mjs: verify current authenticated address, active account, affirmative consent evidence (v1, source and date), tier, linked ID, and provider suppression. Default read-only mode reports planned creation/update; the write path adds/unlinks only #3/#4, never globally deletes, renames or merges contacts or changes suppression flags. Suppression evidence must be durable before unlink. Never create an opted-out contact. A missing or mismatched previously linked ID requires review. Client must revalidate consent, tier, correspondence, current enable state and authorization immediately before each mutation.
- lifecycle-cleanup.mjs: audit both lists and repair only identities previously managed by HiveTag as verified by durable ownership records. Unknown identities block repair and require manual resolution. Preserve suppression evidence before unlink and other memberships. Recheck eligibility before mutation.
- campaign-preflight.mjs: read both managed lists, verify counts/pagination, current eligible members, links, consent evidence, suppression and outstanding jobs; fail closed if the DB state changes. The result is a manual go/no-go check; it cannot disable Brevo's Send button.

Run `node --test *.test.mjs` from this folder. All 70 tests passed using fictional addresses and fake credentials; no network/user records accessed by the tests.

## Implementation status
The production-specific SQL/worker adapter is prepared. The PostgreSQL fixture rehearsal passed in a rolled-back synthetic schema on staging. Real production runtime deployment, provider audit, cron activation, approved pilot and initial live synchronisation still require the separate approvals described in ROLLOUT.md. No production configuration was changed.

## Rollback

Disable production write setting and dispatcher first, and halt campaign sending. Retain queue, ownership and suppression evidence until reviewed: blindly deleting provider contacts or list memberships would risk unrelated subscriptions, and restoring obsolete list state could violate newer opt-outs. Do not delete or override existing Brevo transactional configuration. Correct any failed jobs and verify a new preflight before re-enabling. External contact changes are not transactionally atomic with the database; a consent change can race a request, so prompt queued reconciliation and a fresh preflight are essential. No production changes or customer emails were made while preparing this candidate.
