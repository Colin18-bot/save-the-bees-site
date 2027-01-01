# Production rollout — approval gates

This is a reviewed draft, not a deployment. All scripts remain under docs/brevo-production-review; no executable migration directory, frontend build, or active production worker was changed.

## Verification performed

- 70 mocked Node tests: policy, lifecycle, campaign preflight and worker adapter. No real provider requests.
- Isolated PostgreSQL fixture rehearsal in HiveTag Staging: exact candidate SQL with schema/table substitutions, fictional profiles, blocked HTTP function, explicit rollback. Assertions covered inactive mode, audited snapshot, invalid/replayed credentials, one in-flight job, service-only RPC/access checks, pilot boundary, ownership intent/finalization, persisted suppression, fresh consent withdrawal, email change/retained decline, confirmation discovery and deletion. Verified fixture objects removed. Existing stage tables and contacts were not used.
- Read-only production schema inspection: profile columns, existing auth/profile triggers, pg_net 0.14.0 HTTP signature. pg_cron not installed in production.
- This is **not** a real production or production Edge-runtime end-to-end test. A live read-only audit is still needed; separately test deployment, permissions/advisors and actual provider responses before enabling contact writes. SQL scheduling is prepared but not run. No real customer addresses were used by the mock or fixture tests.

## 1. Install disabled — explicitly approve first

Confirm exact target project Hive Tag Members, uihngfpmoasnofyrvpmw. Use the Supabase migration tool to install install-candidate.sql, with an explicit installation marker in the same transaction:
```sql
set local hivetag.brevo_install_project='uihngfpmoasnofyrvpmw';
-- followed by reviewed install-candidate.sql
```
Verify the mode is disabled, empty queue/ownership/suppression, no account hooks attached, no production cron job, client access revoked. Review security advisors for new issues. Deploy only the new Edge Function sync-brevo-production with index.ts, worker.mjs, production-policy.mjs, lifecycle-cleanup.mjs, campaign-preflight.mjs; verify_jwt=false only because it atomically claims a one-time token securely through the service-only RPC. An invalid token must be rejected without any Brevo access. Keep existing authentication and transactional functions as-is. Do not install activation-candidate.sql yet. If an RPC is not exposed to service_role because of Data API configuration, diagnose without granting anon/authenticated access.

Worker secrets: BREVO_HIVETAG_SYNC_API_KEY (new contact-only key, not the existing BREVO_API_KEY), BREVO_FREE_LIST_ID=3, BREVO_PREMIUM_LIST_ID=4, BREVO_HIVETAG_SYNC_WRITE_ENABLED=false. Verify IDs; do not overwrite unrelated environment variables. If list ID variable names already exist with different live values, stop and verify before editing. Never paste API keys into chat.

## 2. Read-only audit — explicitly approve provider lookups

Set mode audit only after approval and configuration confirmed. Queue an inventory job with hivetag_brevo_prod.enqueue('inventory') and call hivetag_brevo_prod.tick() manually. Inspect only aggregate results: wouldCreate, wouldUpdate, alreadyCorrect, suppressed, review, owned-list counts, unexpected/stale/incorrect tier, outstanding, databaseChanged. No contacts or suppression records modified. Stop if unknown members, unstable snapshots, incomplete provider results, or any review/conflict. Initial number is an upper bound, not a guaranteed recipient count. Return mode disabled if not proceeding. No cron required for this audit.

## 3. Enable account lifecycle and controlled production pilot — separate approval

Apply activation-candidate.sql with same production guard. This installs only the trusted auth-email-change and profile queuing hooks. A changed auth email now resets a prior affirmative decision to undecided and clears the old link, while explicit decline stays declined. Hooks do not perform external HTTP. The email reset rule applies to all accounts once these hooks are installed, even if the worker is paused; authorize this specifically. Verify actual trigger definitions and that existing authentication/Stripe functions were not altered. 
Choose one confirmed affirmative consenting pilot account controlled by Colin (do not invent consent). Set control mode pilot and exact pilot_user_id. Enable the separate write flag only after explicit write approval. Manually enqueue/discover and dispatch in small steps; verify one contact and its exact list, provider identity, suppression state and unrelated lists. If no suitable consenting pilot account, stop and agree an alternative.

## 4. Backfill and ongoing automatic sync — separate approval

After successful controlled pilot, approve live mode and batch limit (default five discovered accounts per minute, one leased worker at any time). Queue/discover all eligible subjects; no activation merely by creating the database objects. Enable pg_cron and named minutely dispatcher using schedule-candidate.sql only after approval. Verify extension/job and test cron execution. 
Periodic discovery catches email confirmation and account status changes, even without profile updates. Triggers queue tier/consent changes and cleanup. Daily checks refresh existing memberships and provider suppressions. Cleanup only verified historical HiveTag-managed identities; an unexpected contact or ambiguous unfinished intent requires review. Never overwrite existing Brevo contact identity, attributes or unsubscribe flags. Transient failures retry up to five times; an expired lease is recovered safely. Unresolved failures block campaign readiness. Manual review can set a failed job to resolved only after the corresponding issue is verified fixed, with recorded review code, and a new successful preflight. Do not silently discard failures. 
Inspect queue/failed counts and schedule health after rollout. Avoid leaving a permanent backlog. For production campaigns, run fresh preflight immediately before any Send. A ready read-only report is a manual sign-off, not a technical lock on Brevo's UI.

## Stop/rollback

Set control.mode=disabled first; set BREVO_HIVETAG_SYNC_WRITE_ENABLED=false; deactivate the named cron job (do not remove other jobs); stop any campaign activity. Existing in-flight provider request may complete, so inspect pending/processing/retry/failed and recheck lists. Retain ownership/suppression records and review ambiguity; never delete global contacts or restore outdated consent/list membership. Account email change hooks continue to enforce the agreed explicit consent policy unless separately removed on approval. Disabling the sync does not revert provider list membership or send anything.

## Limits / operations

A slow provider can time out a batch/readiness check; this is a failed or retryable result, not approval to send. The initial audit and preflight use bounded list pagination and a 10,000-profile safety ceiling; actual current membership is small. An external mutation cannot be fully atomic with a database change; queued current-state reconciliation and immediate preflight reduce the race but do not eliminate it. Manual review may be necessary if a POST succeeded but its verified result was lost and a different job later finds an unresolved ownership intent. The ledger is pseudonymized, server-only, and must be retained securely for suppression/old-address cleanup; agree retention/review with the operator. The implementation never sends campaigns itself.
