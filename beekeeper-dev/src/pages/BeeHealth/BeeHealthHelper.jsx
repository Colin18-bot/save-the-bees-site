// src/pages/BeeHealth/BeeHealthHelper.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BEE_HEALTH_RULES } from "../../utils/BeeHealthRules";

/**
 * Route-based triage:
 * - One question at a time (guided)
 * - Yes / No / Not sure for tri
 * - Expand all for power users
 * - Manual "Get results" appears ONLY when relevant questions are complete
 *
 * Flags:
 * - tri: <id>_yes / <id>_no / <id>_unknown
 * - select: <id>_<value>  (e.g. season_summer, qb_population_change_dropped_a_lot)
 * - multi: <id> === true  (e.g. recent_move)
 */

export default function BeeHealthHelper() {
  const { questions, outcomes, redFlags, urgentReporting, confidence, safety, routes } =
    BEE_HEALTH_RULES;

  const initialState = useMemo(
    () => ({
      primary_route: "",
      inspection_level: "",
      season: "",
      onset_speed: "",
      colony_strength: "",
      // multi + tri are added dynamically
      // guided-only: we store optional multi completion as __done_<questionId>
    }),
    []
  );

  const [answers, setAnswers] = useState(initialState);
  const [mode, setMode] = useState("guided"); // guided | all
  const [results, setResults] = useState(null);

  // Optional debug
  const [showDebug, setShowDebug] = useState(false);

  // Guided state
  const [currentId, setCurrentId] = useState(null);
  const [highlightId, setHighlightId] = useState(null);
  const pendingScrollRef = useRef(null);
  const guidedHistoryRef = useRef([]);

  const isTri = (v) => v === "yes" || v === "no" || v === "unknown";

  const setSelect = (id, value) => setAnswers((p) => ({ ...p, [id]: value }));
  const setTri = (id, value) => setAnswers((p) => ({ ...p, [id]: value }));
  const toggleMulti = (id) => setAnswers((p) => ({ ...p, [id]: !p[id] }));

  function resetAll() {
    setAnswers(initialState);
    setResults(null);
    setCurrentId(null);
    setHighlightId(null);
    pendingScrollRef.current = null;
    guidedHistoryRef.current = [];
    setMode("guided");
  }

  // Clause evaluator for showIf/when blocks
  function evalClause(clause, flags) {
    if (!clause) return true;
    const any = clause.any || [];
    const all = clause.all || [];
    const not = clause.not || [];

    const anyOk = any.length === 0 ? true : any.some((k) => !!flags[k]);
    const allOk = all.length === 0 ? true : all.every((k) => !!flags[k]);
    const notOk = not.length === 0 ? true : not.every((k) => !flags[k]);

    return anyOk && allOk && notOk;
  }

  // -------- flags (engine) --------
  const flags = useMemo(() => {
    const f = {};

    Object.entries(answers).forEach(([k, v]) => {
      // select -> flags like season_summer
      if (typeof v === "string" && v && !isTri(v)) {
        f[`${k}_${v}`] = true;
      }

      // boolean -> multi flags (and also our __done_* markers)
      if (typeof v === "boolean") {
        f[k] = v;
      }

      // tri -> flags like qb_eggs_seen_no
      if (isTri(v)) {
        f[`${k}_${v}`] = true;
        if (v === "yes") f[k] = true; // convenience yes-flag
      }
    });

    // Route flags
    if (answers.primary_route) f[answers.primary_route] = true;

    // Inspection gating
    f.opened_frames_ok =
      answers.inspection_level === "opened_quick" || answers.inspection_level === "full_inspection";

    // Helper used by normalizeWhen()
    f.season_winter_or_early_spring = ["season_winter", "season_early_spring"].some(
      (k) => f[k] === true
    );

    return f;
  }, [answers]);

  // ----- build question list for this run -----
  // ✅ memoised so it doesn't create a new [] every render (fixes lint warning)
  const foundation = useMemo(() => questions?.foundation || [], [questions]);

  const routeKey = useMemo(() => {
    const r = answers.primary_route;
    if (!r) return null;

    const map = {
      route_entrance_activity: "entrance_activity",
      route_queen_brood: "queen_brood",
      route_dead_dying: "dead_dying",
      route_post_mortem: "post_mortem",
      route_feeding_stores: "feeding_stores",
      route_comb_building: "comb_building",
      route_pests_predators: "pests_predators",
      route_brood_disease: "brood_disease",
      route_temperament: "temperament",
      // unsure starts with entrance-ish
      route_unsure: "entrance_activity",
    };

    return map[r] || null;
  }, [answers.primary_route]);

  const routeQuestions = useMemo(() => {
    if (!routeKey) return [];
    const bank = questions?.[routeKey] || [];
    return bank.filter((q) => evalClause(q.showIf, flags));
  }, [routeKey, questions, flags]);

  const selectedRouteInfo = useMemo(() => {
    if (!answers.primary_route) return null;
    return (routes || []).find((r) => r.id === answers.primary_route) || null;
  }, [answers.primary_route, routes]);

  const allQuestionsInOrder = useMemo(() => {
    return [...foundation, ...routeQuestions].filter(Boolean);
  }, [foundation, routeQuestions]);

  // Map question id -> label (for nicer "next checks" buttons)
  const qLabelById = useMemo(() => {
    const m = new Map();
    for (const q of allQuestionsInOrder) {
      if (q?.id) m.set(q.id, q.label || q.id);
    }
    return m;
  }, [allQuestionsInOrder]);

  // ---------- guided optional multi handling ----------
  // ✅ stable function + included where used (fixes missing-deps warnings)
  const isMultiDone = useCallback((qid) => !!answers[`__done_${qid}`], [answers]);

  const markMultiDone = (qid) => {
    setAnswers((p) => ({ ...p, [`__done_${qid}`]: true }));
  };

  const clearMultiDone = (qid) => {
    setAnswers((p) => {
      const next = { ...p };
      delete next[`__done_${qid}`];
      return next;
    });
  };

  const isMultiEmpty = (q) => {
    const opts = q?.options || [];
    if (!opts.length) return true;
    return opts.every((opt) => !answers[opt.id]);
  };

  // ----- next unanswered -----
  // Required: select + tri first. Then (guided only) offer multi questions once (optional).
  const computedNextId = useMemo(() => {
    // 1) required questions
    for (const q of allQuestionsInOrder) {
      if (q.kind === "select") {
        if (!answers[q.id]) return q.id;
      } else if (q.kind === "tri") {
        if (!isTri(answers[q.id])) return q.id;
      }
    }

    // 2) optional multi (guided only)
    if (mode === "guided") {
      for (const q of allQuestionsInOrder) {
        if (q.kind !== "multi") continue;
        if (isMultiDone(q.id)) continue;
        // show it once even if empty (user can Skip)
        return q.id;
      }
    }

    return null;
  }, [allQuestionsInOrder, answers, mode, isMultiDone]);

  const allAnswered = !computedNextId;

  // Set first question
  useEffect(() => {
    if (mode !== "guided") return;
    if (!currentId && computedNextId) setCurrentId(computedNextId);
  }, [mode, currentId, computedNextId]);

  // Scroll to pending (works in BOTH guided + all because highlightId changes on jump)
  useEffect(() => {
    const id = pendingScrollRef.current;
    if (!id) return;

    const t = setTimeout(() => {
      const el = document.getElementById(`q-${id}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      pendingScrollRef.current = null;
    }, 50);

    return () => clearTimeout(t);
  }, [mode, currentId, highlightId]);

  // Highlight fade
  useEffect(() => {
    if (!highlightId) return;
    const t = setTimeout(() => setHighlightId(null), 1800);
    return () => clearTimeout(t);
  }, [highlightId]);

  // Find current question object
  const currentQuestion = useMemo(() => {
    if (!currentId) return null;
    return allQuestionsInOrder.find((q) => q.id === currentId) || null;
  }, [currentId, allQuestionsInOrder]);

  function askNextAuto() {
    if (!computedNextId) return;
    setCurrentId(computedNextId);
    setHighlightId(computedNextId);
    pendingScrollRef.current = computedNextId;
  }

  function pushHistory(id, prevValue) {
    guidedHistoryRef.current.push({ id, prevValue });
    if (guidedHistoryRef.current.length > 200) guidedHistoryRef.current.shift();
  }

  function goBackOne() {
    const last = guidedHistoryRef.current.pop();
    if (!last) return;

    setAnswers((prev) => {
      const next = { ...prev };
      if (last.prevValue === undefined) delete next[last.id];
      else next[last.id] = last.prevValue;
      return next;
    });

    // If we go back to a multi question, clear its done marker so it can be shown again properly
    if (String(last.id || "").startsWith("__done_")) {
      const qid = String(last.id).replace("__done_", "");
      clearMultiDone(qid);
    }

    setCurrentId(
      String(last.id || "").startsWith("__done_") ? String(last.id).replace("__done_", "") : last.id
    );
    setHighlightId(
      String(last.id || "").startsWith("__done_") ? String(last.id).replace("__done_", "") : last.id
    );
    pendingScrollRef.current = String(last.id || "").startsWith("__done_")
      ? String(last.id).replace("__done_", "")
      : last.id;

    setResults(null);
  }

  function answerCurrent(value) {
    if (!currentId) return;
    const q = currentQuestion;
    if (!q) return;

    const prevValue = answers[currentId];

    if (q.kind === "select") {
      if (prevValue === value) return;
      pushHistory(currentId, prevValue || undefined);
      setSelect(currentId, value);
    } else if (q.kind === "tri") {
      if (prevValue === value) return;
      pushHistory(currentId, prevValue);
      setTri(currentId, value);
    }

    setResults(null);
  }

  function toggleMultiInGuided(optId) {
    const prevValue = answers[optId];
    pushHistory(optId, prevValue);
    toggleMulti(optId);
    setResults(null);
  }

  function skipMultiInGuided(qid) {
    const key = `__done_${qid}`;
    const prevValue = answers[key];
    pushHistory(key, prevValue);
    markMultiDone(qid);
    setResults(null);
  }

  // Auto-advance when answered
  useEffect(() => {
    if (mode !== "guided") return;
    if (!currentId) return;

    const q = currentQuestion;
    if (!q) return;

    const nowAnswered =
      (q.kind === "select" && !!answers[currentId]) ||
      (q.kind === "tri" && isTri(answers[currentId])) ||
      (q.kind === "multi" && isMultiDone(q.id)); // ✅ uses stable callback

    if (nowAnswered) {
      const next = computedNextId;
      if (next && next !== currentId) {
        setCurrentId(next);
        setHighlightId(next);
        pendingScrollRef.current = next;
      }
    }
  }, [answers, mode, currentId, computedNextId, currentQuestion, isMultiDone]);

  // --- JUMP TO QUESTION (used by results) ---
  function jumpToQuestion(id) {
    if (!id) return;
    const exists = allQuestionsInOrder.some((q) => q.id === id);
    if (!exists) return;

    // In guided mode, bring it into focus as the “current” question
    if (mode === "guided") {
      setCurrentId(id);
      setHighlightId(id);
      pendingScrollRef.current = id;
    } else {
      // In expand-all mode, just scroll & highlight
      setHighlightId(id);
      pendingScrollRef.current = id;
    }
  }

  // --- urgent hit ---
  function getUrgentHit() {
    for (const rule of urgentReporting || []) {
      const any = rule.any || [];
      const all = rule.all || [];
      const not = rule.not || [];

      const anyOk = any.length ? any.some((k) => flags[k] === true) : false;
      const allOk = all.length ? all.every((k) => flags[k] === true) : true;
      const notOk = not.length ? not.every((k) => flags[k] !== true) : true;

      if (anyOk && allOk && notOk) return rule;
    }
    return null;
  }

  // --- confidence helpers ---
  function confidenceLabelFromScore(score, threshold) {
    // Default to BeeHealthRules.js config: veryLikely/likely/possible
    const cfg = confidence || {
      veryLikely: { label: "Very likely", minOver: 3 },
      likely: { label: "Likely", minOver: 1 },
      possible: { label: "Possible", minOver: 0 },
    };

    const over = score - threshold;
    if (over >= (cfg.veryLikely?.minOver ?? 3)) return cfg.veryLikely?.label ?? "Very likely";
    if (over >= (cfg.likely?.minOver ?? 1)) return cfg.likely?.label ?? "Likely";
    return cfg.possible?.label ?? "Possible";
  }

  function normalizeWhen(whenObj) {
    const out = { ...(whenObj || {}) };

    // allow any2 as convenience OR list (legacy)
    if (out.any2) {
      out.any = [...(out.any || []), ...(Array.isArray(out.any2) ? out.any2 : [])];
      delete out.any2;
    }

    // expand the winter/early-spring helper if present
    if ((out.any || []).includes("season_winter_or_early_spring")) {
      out.any = (out.any || [])
        .filter((x) => x !== "season_winter_or_early_spring")
        .concat(["season_winter", "season_early_spring"]);
    }

    return out;
  }

  function ruleScore(whenObj) {
    const when = normalizeWhen(whenObj);
    const all = when.all || [];
    const any = when.any || [];

    let score = 0;

    for (const k of all) if (flags[k] === true) score += 2;

    const anyMatched = any.filter((k) => flags[k] === true);
    if (any.length) {
      if (anyMatched.length > 0) score += 2;
      score += anyMatched.length;
    }

    const threshold = all.length * 2 + (any.length ? 2 : 0);
    return { score, threshold };
  }

  // -- run outcomes --
  function runAssessment() {
    const urgentHit = getUrgentHit();

    // Hard red-flag override
    const redHit = (redFlags || []).find((k) => flags[k] === true);
    if (redHit) {
      const overrideOutcome = outcomes?.disease_foulbrood_red_flag || null;

      setResults({
        type: "override",
        redHit,
        urgentHit,
        top: [],
        nextChecks: [],
        learnMore: Array.isArray(overrideOutcome?.learnMore) ? overrideOutcome.learnMore : [],
        images: Array.isArray(overrideOutcome?.images) ? overrideOutcome.images : [],
        whatToLookFor: Array.isArray(overrideOutcome?.whatToLookFor)
          ? overrideOutcome.whatToLookFor
          : [],
        confidenceWhy: Array.isArray(overrideOutcome?.confidenceWhy)
          ? overrideOutcome.confidenceWhy
          : [],
      });
      return;
    }

    const matched = [];

    for (const [key, def] of Object.entries(outcomes || {})) {
      if (key === "disease_foulbrood_red_flag") continue;
      const when = normalizeWhen(def.when || {});
      const ok = evalClause(
        { all: when.all || [], any: when.any || [], not: when.not || [] },
        flags
      );
      if (!ok) continue;

      // excludeIf: if it matches => skip
      if (def.excludeIf && evalClause(def.excludeIf, flags)) continue;

      const { score, threshold } = ruleScore(def.when || {});
      const confidenceText = def.confidenceHint || confidenceLabelFromScore(score, threshold);

      const rawNext = def.nextChecks || def.followUp || def.checks || [];
      const nextChecks = Array.isArray(rawNext) ? rawNext : [];

      matched.push({
        key,
        title: def.title,
        severity: def.severity || "info",
        urgency: def.urgency || "normal",
        confidence: confidenceText,
        why: def.why || [],
        actions: def.actions || [],
        whenToWorry: def.whenToWorry || [],
        nextChecks,
        learnMore: Array.isArray(def.learnMore) ? def.learnMore : [],
        images: Array.isArray(def.images) ? def.images : [],
        whatToLookFor: Array.isArray(def.whatToLookFor) ? def.whatToLookFor : [],
        confidenceWhy: Array.isArray(def.confidenceWhy) ? def.confidenceWhy : [],
      });
    }

    const sevRank = (s) => (s === "alert" ? 3 : s === "warning" ? 2 : 1);
    const confRank = (c) =>
      String(c).toLowerCase().includes("very")
        ? 3
        : String(c).toLowerCase().includes("likely")
          ? 2
          : 1;

    matched.sort((a, b) => {
      const d1 = sevRank(b.severity) - sevRank(a.severity);
      if (d1 !== 0) return d1;
      const d2 = confRank(b.confidence) - confRank(a.confidence);
      if (d2 !== 0) return d2;
      return a.key.localeCompare(b.key);
    });

    const top = matched.slice(0, 5);

    console.log("BEE HEALTH TOP RESULTS:", top);

    // Build recommended next checks:
    const validQIds = new Set(allQuestionsInOrder.map((q) => q.id));
    const nextChecks = [];
    const seen = new Set();

    for (const r of top) {
      for (const id of r.nextChecks || []) {
        if (!id) continue;
        if (!validQIds.has(id)) continue;
        if (seen.has(id)) continue;
        seen.add(id);
        nextChecks.push(id);
      }
    }

    setResults({
      type: "normal",
      urgentHit,
      top,
      nextChecks,
    });
  }

  const canGoBack = guidedHistoryRef.current.length > 0;

  // ---------------- UI ----------------
  return (
    <div className="p-6 max-w-5xl">
      {/* Print rules */}
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          body { background: white !important; }
          #beehealth-print { padding: 0 !important; max-width: none !important; }
          .print-card { break-inside: avoid; page-break-inside: avoid; }
        }
      `}</style>

      {/* TOP DISCLAIMER */}
      <div className="mb-4 rounded border border-yellow-200 bg-yellow-50 p-4 text-sm text-gray-800 no-print">
        <div className="font-semibold">Important</div>

        <p className="mt-1">
          This checker provides educational inspection-support guidance only. It does
          not diagnose disease or confirm colony health.
        </p>

        <p className="mt-2">
          If you suspect a notifiable disease or pest, follow current official UK
          bee-health guidance and reporting requirements.
        </p>
      </div>

      {/* HOW IT WORKS */}
      <div className="mb-5 rounded border bg-white p-4 text-sm text-gray-800 no-print">
        <details>
          <summary className="cursor-pointer font-semibold">
            How this checker works
          </summary>

          <div className="mt-3 space-y-3 text-gray-700">
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <b>Step 1:</b> Choose what you’re mainly seeing.
              </li>
              <li>
                <b>Step 2:</b> Answer what you can. Use <b>Not sure</b> if you cannot confirm something.
              </li>
              <li>
                <b>Step 3:</b> HiveTag will suggest possible explanations and what to check next.
              </li>
            </ul>

            <p className="text-xs text-gray-600">
              Tip: If you haven’t opened the hive, choose “Entrance only” so the checker avoids brood-frame questions.
            </p>
          </div>
        </details>
      </div>

      <header className="mb-5 no-print">
        <div className="flex flex-col items-start gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
          <div className="w-full">
            <h2 className="text-3xl font-bold">Colony Health Check</h2>
            <p className="text-sm text-gray-600 mt-1">
              One question at a time. Expand all if you prefer.
            </p>
          </div>

          <div className="w-full md:w-auto">
            <div className="flex flex-wrap justify-center md:justify-end items-center gap-2">
              <button
                type="button"
                onClick={resetAll}
                className="px-3 py-2 rounded border text-sm bg-white hover:bg-gray-50"
              >
                Reset all
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode((m) => (m === "guided" ? "all" : "guided"));
                  // If switching to guided and we haven't started, kick off the first question
                  setResults(null);
                  if (mode === "all" && !currentId && computedNextId) {
                    setCurrentId(computedNextId);
                    setHighlightId(computedNextId);
                    pendingScrollRef.current = computedNextId;
                  }
                }}
                className="px-3 py-2 rounded border text-sm bg-white hover:bg-gray-50"
              >
                {mode === "guided" ? "Expand all" : "Guided mode"}
              </button>

              <button
                type="button"
                onClick={() => setShowDebug((v) => !v)}
                className="px-3 py-2 rounded border text-sm bg-white hover:bg-gray-50"
              >
                {showDebug ? "Hide debug" : "Show debug"}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* PRINT HEADER */}
      <div className="print-only hidden" id="beehealth-print">
        <div className="mb-3">
          <div className="text-2xl font-bold">HiveTag — Colony Health Check</div>
          <div className="text-sm text-gray-700">
            Educational inspection-support guidance only — not a diagnosis. If a notifiable disease
            or pest is suspected, do not move bees, colonies, frames, comb, honey or equipment.
            Follow current official UK bee-health guidance and reporting requirements.
          </div>
        </div>
      </div>

      {selectedRouteInfo ? (
        <div className="mb-4 rounded border bg-white p-4 text-sm text-gray-800 no-print">
          <div className="font-semibold">{selectedRouteInfo.label}</div>
          <p className="mt-1 text-gray-600">{selectedRouteInfo.description}</p>
        </div>
      ) : null}

      {showDebug ? (
        <div className="no-print mb-4 rounded border bg-white p-4 text-xs">
          <div className="font-semibold mb-2">Debug</div>
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <div className="font-semibold">answers</div>
              <pre className="overflow-auto whitespace-pre-wrap">
                {JSON.stringify(answers, null, 2)}
              </pre>
            </div>
            <div>
              <div className="font-semibold">flags</div>
              <pre className="overflow-auto whitespace-pre-wrap">
                {JSON.stringify(flags, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      ) : null}

      {mode === "guided" ? (
        <div className="space-y-4">
          <div className="rounded border bg-white p-5 no-print">
            <div className="flex items-center justify-between gap-3">
              <div className="font-semibold">Next question</div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goBackOne}
                  disabled={!canGoBack}
                  className={`px-3 py-1.5 rounded text-sm border ${
                    canGoBack ? "bg-white hover:bg-gray-50" : "bg-gray-50 text-gray-400"
                  }`}
                >
                  ← Back
                </button>

                <button
                  type="button"
                  onClick={askNextAuto}
                  disabled={!computedNextId}
                  className={`px-3 py-1.5 rounded text-sm border ${
                    computedNextId ? "bg-white hover:bg-gray-50" : "bg-gray-50 text-gray-400"
                  }`}
                >
                  Ask next →
                </button>
              </div>
            </div>

            {!currentQuestion ? (
              <div className="mt-4 text-sm text-gray-600">
                {allAnswered && !results ? (
                  <CompletionBanner hasResults={false} onGetResults={runAssessment} />
                ) : !allAnswered ? (
                  "Click “Ask next” to start."
                ) : null}
              </div>
            ) : currentQuestion.kind === "select" ? (
              <div className="mt-3">
                <SelectCard
                  id={currentQuestion.id}
                  label={currentQuestion.label}
                  help={currentQuestion.help}
                  value={answers[currentQuestion.id] || ""}
                  options={currentQuestion.options}
                  onChange={(v) => answerCurrent(v)}
                  highlight={highlightId === currentQuestion.id}
                />
              </div>
            ) : currentQuestion.kind === "tri" ? (
              <div className="mt-3">
                <TriCard
                  id={currentQuestion.id}
                  label={currentQuestion.label}
                  help={currentQuestion.help}
                  value={answers[currentQuestion.id]}
                  onChange={(v) => answerCurrent(v)}
                  highlight={highlightId === currentQuestion.id}
                />
              </div>
            ) : currentQuestion.kind === "multi" ? (
              <div className="mt-3" id={`q-${currentQuestion.id}`}>
                <MultiCard
                  label={currentQuestion.label}
                  help={currentQuestion.help}
                  options={currentQuestion.options}
                  answers={answers}
                  onToggle={(optId) => toggleMultiInGuided(optId)}
                />

                {/* Guided-only controls for optional multi */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-gray-600">
                    Optional: tick anything that applies, then get results — or skip.
                  </div>

                  <div className="flex gap-2">
                    {isMultiEmpty(currentQuestion) ? (
                      <button
                        type="button"
                        onClick={() => {
                          skipMultiInGuided(currentQuestion.id);
                          runAssessment();
                        }}
                        className="px-4 py-2 rounded bg-yellow-500 hover:bg-yellow-600 text-black font-medium text-sm"
                      >
                        Skip & get results →
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isMultiDone(currentQuestion.id)) {
                            const key = `__done_${currentQuestion.id}`;
                            pushHistory(key, answers[key]);
                            markMultiDone(currentQuestion.id);
                          }

                          runAssessment();
                        }}
                        className="px-4 py-2 rounded bg-yellow-500 hover:bg-yellow-600 text-black font-medium text-sm"
                      >
                        Get results →
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : null}

            {allAnswered && !results && currentQuestion?.kind !== "multi" ? (
              <div className="mt-4">
                <CompletionBanner hasResults={false} onGetResults={runAssessment} />
              </div>
            ) : null}
          </div>

          {results ? (
            <ResultsPanel
              results={results}
              onPrint={() => openColonyHealthPrintPreview(selectedRouteInfo?.label, results, qLabelById)}
              onJump={jumpToQuestion}
              qLabelById={qLabelById}
              safety={safety}
            />
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded border bg-white p-5 no-print">
            <h2 className="font-semibold mb-3">All questions</h2>

            <div className="space-y-4">
              {allQuestionsInOrder.map((q) => {
                if (q.kind === "select") {
                  return (
                    <div key={q.id}>
                      <SelectCard
                        id={q.id}
                        label={q.label}
                        help={q.help}
                        value={answers[q.id] || ""}
                        options={q.options}
                        onChange={(v) => {
                          setSelect(q.id, v);
                          setResults(null);
                        }}
                        highlight={highlightId === q.id}
                      />
                    </div>
                  );
                }
                if (q.kind === "tri") {
                  return (
                    <div key={q.id}>
                      <TriCard
                        id={q.id}
                        label={q.label}
                        help={q.help}
                        value={answers[q.id]}
                        onChange={(v) => {
                          setTri(q.id, v);
                          setResults(null);
                        }}
                        highlight={highlightId === q.id}
                      />
                    </div>
                  );
                }
                if (q.kind === "multi") {
                  return (
                    <div key={q.id}>
                      <MultiCard
                        label={q.label}
                        help={q.help}
                        options={q.options}
                        answers={answers}
                        onToggle={(optId) => {
                          toggleMulti(optId);
                          setResults(null);
                        }}
                      />
                    </div>
                  );
                }
                return null;
              })}
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={runAssessment}
                className="px-5 py-2 rounded bg-yellow-500 hover:bg-yellow-600 text-black font-medium text-sm"
              >
                Get results
              </button>
              <div className="text-sm text-gray-600">
                If you change answers, click <b>Get results</b> again.
              </div>
            </div>
          </div>

          <ResultsPanel
            results={results}
            onPrint={() => openColonyHealthPrintPreview(selectedRouteInfo?.label, results, qLabelById)}
            onJump={jumpToQuestion}
            qLabelById={qLabelById}
            safety={safety}
          />
        </div>
      )}
    </div>
  );
}

/* ---------------- Completion banner ---------------- */

function CompletionBanner({ hasResults, onGetResults }) {
  return (
    <div className="rounded border border-green-300 bg-green-50 p-4">
      <div className="text-lg font-bold text-green-900">Results ready</div>
      <p className="text-sm mt-1 text-green-900">
        {hasResults
          ? "You’ve already generated results. If you change any answers, click Get results again."
          : "You’ve answered all relevant questions. Click Get results to see guidance below."}
      </p>
      <div className="mt-3">
        <button
          type="button"
          onClick={onGetResults}
          className="px-5 py-2 rounded bg-yellow-500 hover:bg-yellow-600 text-black font-medium text-sm"
        >
          Get results
        </button>
      </div>
    </div>
  );
}

/* ---------------- Cards ---------------- */

function SelectCard({ id, label, help, value, options, onChange, highlight }) {
  return (
    <div
      id={`q-${id}`}
      className={`rounded border p-4 ${highlight ? "ring-2 ring-yellow-400 bg-yellow-50" : "bg-white"}`}
    >
      <div className="font-semibold">{label}</div>
      {help ? <div className="text-xs text-gray-600 mt-1">{help}</div> : null}

      <select
        className="mt-3 w-full border rounded px-3 py-2"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Select…</option>
        {options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function TriCard({ id, label, help, value, onChange, highlight }) {
  return (
    <div
      id={`q-${id}`}
      className={`rounded border p-4 ${highlight ? "ring-2 ring-yellow-400 bg-yellow-50" : "bg-white"}`}
    >
      <div className="font-semibold">{label}</div>
      {help ? <div className="text-xs text-gray-600 mt-1">{help}</div> : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <TriButton active={value === "yes"} onClick={() => onChange("yes")}>
          Yes
        </TriButton>
        <TriButton active={value === "no"} onClick={() => onChange("no")}>
          No
        </TriButton>
        <TriButton active={value === "unknown"} onClick={() => onChange("unknown")}>
          Not sure
        </TriButton>
      </div>
    </div>
  );
}

function TriButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2 rounded border text-sm transition ${
        active ? "bg-yellow-500 border-yellow-500 text-black" : "bg-white hover:bg-gray-50"
      }`}
    >
      {children}
    </button>
  );
}

function MultiCard({ label, help, options, answers, onToggle }) {
  return (
    <div className="rounded border p-4 bg-gray-50">
      <div className="font-semibold">{label}</div>
      {help ? <div className="text-xs text-gray-600 mt-1">{help}</div> : null}

      <div className="mt-3 grid sm:grid-cols-2 gap-2">
        {options?.map((opt) => (
          <label key={opt.id} className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={!!answers[opt.id]}
              onChange={() => onToggle(opt.id)}
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Outcome images ---------------- */

function OutcomeImages({ images }) {
  if (!images?.length) return null;

  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {images.map((img, i) => {
        const src = img.fileName ? `/images/bee-health/outcomes/${img.fileName}` : img.src || "";

        if (!src) return null;

        return (
          <figure key={i} className="rounded border bg-white overflow-hidden">
            <img
              src={src}
              alt={img.alt || "Illustrative bee health example"}
              className="w-full h-44 object-cover"
              loading="lazy"
            />
            <figcaption className="p-3 text-xs text-gray-700">
              <div className="font-semibold text-gray-800">
                Illustrative example — not a diagnosis
              </div>
              {img.caption ? <div className="mt-1">{img.caption}</div> : null}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}

/* ---------------- Results ---------------- */

function ResultsPanel({ results, onPrint, onJump, qLabelById, safety }) {
  const InspectorSafeDisclaimer = () => (
    <div className="p-4 rounded border bg-white print-card">
      <div className="font-semibold">Important safety guidance</div>

      <ul className="list-disc pl-5 text-sm mt-2 space-y-1 text-gray-800">
        <li>
          These results provide educational inspection-support guidance only. They do not diagnose
          disease, confirm infection or replace a physical hive inspection, laboratory testing, a
          bee inspector or other qualified professional advice.
        </li>

        <li>
          If a notifiable disease or pest is suspected, do not move bees, colonies, frames, comb,
          honey or equipment. Follow current official UK bee-health guidance and reporting
          requirements.
        </li>

        <li>
          Avoid combining colonies or exchanging frames until the cause of the concern is better
          understood.
        </li>

        <li>
          Where signs are severe, uncertain or worsening, seek help from a bee inspector, your
          beekeeping association, an experienced mentor or another appropriate professional.
        </li>
      </ul>
    </div>
  );

  if (!results) {
    return (
      <div className="p-5 rounded border bg-white print-card">
        <div className="font-semibold">Results</div>
        <p className="text-sm text-gray-600 mt-1">
          Answer questions above, then click <b>Get results</b>.
        </p>
      </div>
    );
  }

  if (results.type === "override") {
    return (
      <div id="beehealth-results" className="space-y-3">
        <div className="p-5 rounded border border-red-400 bg-red-50 print-card">
          <h3 className="font-bold text-red-800 text-lg">Important — immediate action required</h3>
          <p className="mt-2 text-sm text-red-900">
            A red-flag sign was selected. This can be consistent with a <b>notifiable</b> brood
            disease.
            <b> Do not move</b> colonies or equipment off site.
          </p>
        </div>

        <InspectorSafeDisclaimer />

        <OutcomeImages images={results.images} />

        {results.urgentHit ? (
          <div className="p-5 rounded border border-red-300 bg-red-50 print-card">
            <div className="font-bold text-red-800">Urgent reporting note</div>
            <p className="text-sm text-red-900 mt-1">{results.urgentHit.label}</p>
          </div>
        ) : null}

        <div className="p-5 rounded border bg-white print-card">
          <div className="font-semibold">Recommended reading</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {results.learnMore?.map((link, i) => (
              <a
                key={i}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded border bg-white px-3 py-1.5 text-sm hover:bg-gray-50"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>

        <div className="no-print">
          <button
            type="button"
            onClick={onPrint}
            className="px-4 py-2 rounded border bg-white hover:bg-gray-50 text-sm"
          >
            Print results
          </button>
        </div>
        {safety?.printFooter?.length ? (
          <div className="hidden print-only text-xs text-gray-700 mt-4 border-t pt-3">
            {safety.printFooter.map((item, index) => (
              <div key={index}>{item}</div>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div id="beehealth-results" className="space-y-3">
      <div className="p-4 rounded border bg-white no-print print-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-semibold">Results</div>
            <p className="text-sm text-gray-600 mt-1">
              These are possible guidance suggestions based on your answers, not confirmed
              diagnoses.
            </p>
          </div>

          <button
            type="button"
            onClick={onPrint}
            className="px-4 py-2 rounded border bg-white hover:bg-gray-50 text-sm"
          >
            Print results
          </button>
        </div>
      </div>

      {results.urgentHit ? (
        <div className="p-5 rounded border border-red-300 bg-red-50 print-card">
          <div className="font-bold text-red-800">Urgent reporting note</div>
          <p className="text-sm text-red-900 mt-1">{results.urgentHit.label}</p>
        </div>
      ) : null}

      <div className="hidden print-only health-print-safety">
        <InspectorSafeDisclaimer />
      </div>

      {results.nextChecks?.length ? (
        <div className="p-5 rounded border bg-white print-card no-print">
          <div className="font-semibold">Recommended next checks</div>
          <div className="text-sm text-gray-600 mt-1">Click one to jump to that question.</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {results.nextChecks.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onJump?.(id)}
                className="px-3 py-1.5 rounded border bg-white hover:bg-gray-50 text-sm"
              >
                {qLabelById?.get(id) || id}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {results.top?.length ? (
        results.top.map((r) => {
          const severityStyle =
            r.severity === "alert"
              ? {
                  card: "border-red-400 bg-red-50 border-l-8 border-l-red-600",
                  badge: "bg-red-100 text-red-800 border-red-300",
                  label: "Critical",
                }
              : r.severity === "warning"
                ? {
                    card: "border-amber-400 bg-amber-50 border-l-8 border-l-amber-500",
                    badge: "bg-amber-100 text-amber-900 border-amber-300",
                    label: "Needs attention",
                  }
                : {
                    card: "border-blue-200 bg-blue-50 border-l-8 border-l-blue-500",
                    badge: "bg-blue-100 text-blue-800 border-blue-300",
                    label: "Information",
                  };

          return (
            <div key={r.key} className={`p-5 rounded border ${severityStyle.card} print-card`}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <h3 className="text-lg font-bold break-words">{r.title}</h3>
                <div className="flex flex-wrap items-center gap-2 text-xs sm:flex-col sm:items-end sm:gap-1">
                  <span
                    className={`rounded-full border px-2 py-1 font-semibold ${severityStyle.badge}`}
                  >
                    {severityStyle.label}
                  </span>
                  <span className="text-gray-600 capitalize">{r.urgency}</span>
                  <span className="text-gray-600">{r.confidence}</span>
                </div>
              </div>

              <OutcomeImages images={r.images} />

              {r.actions?.length ? (
                <>
                  <div className="mt-3 font-semibold text-sm">What to do next</div>
                  <ul className="list-disc pl-5 text-sm mt-1 space-y-1">
                    {r.actions.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </>
              ) : null}

              {r.whenToWorry?.length ? (
                <>
                  <div className="mt-3 font-semibold text-sm">When to worry / get help</div>
                  <ul className="list-disc pl-5 text-sm mt-1 space-y-1">
                    {r.whenToWorry.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </>
              ) : null}
              {r.learnMore?.length ? (
                <>
                  <div className="mt-3 font-semibold text-sm">Recommended reading</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.learnMore.map((link, i) => (
                      <a
                        key={i}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border bg-white px-3 py-1.5 text-sm hover:bg-gray-50"
                      >
                        {link.label}
                      </a>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          );
        })
      ) : (
        <div className="p-5 rounded border bg-green-50 border-green-300 print-card">
          <h3 className="font-semibold">No clear issue identified</h3>
          <p className="text-sm mt-1">
            Try switching your route at the top or adding more observations.
          </p>
        </div>
      )}

      {safety?.printFooter?.length ? (
        <div className="hidden print-only text-xs text-gray-700 mt-4 border-t pt-3">
          {safety.printFooter.map((item, index) => (
            <div key={index}>{item}</div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ---------------- Dedicated Colony Health Check print document ---------------- */

function openColonyHealthPrintPreview(routeLabel, results, qLabelById) {
  const source = document.getElementById("beehealth-results");
  const header = document.getElementById("beehealth-print");
  if (!source || !header || !results) return;

  const preview = window.open("", "_blank");
  if (!preview) {
    window.alert("Please allow pop-ups for HiveTag to open the print preview.");
    return;
  }
  preview.opener = null;
  const doc = preview.document;
  doc.documentElement.lang = "en-GB";
  doc.title = "HiveTag – Colony Health Check";
  const base = doc.createElement("base");
  base.href = document.baseURI;
  const charset = doc.createElement("meta");
  charset.setAttribute("charset", "utf-8");
  doc.head.replaceChildren(charset, base);
  const pending = [];
  document.head.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
    const copy = doc.importNode(node, true);
    if (node.tagName === "LINK") {
      copy.href = node.href;
      pending.push(new Promise((resolve) => {
        copy.addEventListener("load", resolve, { once: true });
        copy.addEventListener("error", resolve, { once: true });
      }));
    }
    doc.head.append(copy);
  });

  const style = doc.createElement("style");
  style.textContent = `
    @page { size:A4 portrait; margin:12mm; }
    html, body { margin:0; padding:0; background:#ececec; }
    body { font:13px/1.35 Arial, Helvetica, sans-serif; color:#111; }
    .health-toolbar { position:sticky; top:0; z-index:10; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; padding:12px 18px; background:#1a3329; color:white; }
    .health-toolbar button { background:white; color:#1a3329; border:1px solid #b8c4be; padding:8px 14px; border-radius:8px; font-weight:700; cursor:pointer; }
    .health-toolbar button:disabled { opacity:.6; cursor:wait; }
    .health-actions { display:flex; gap:8px; }
    .health-document { box-sizing:border-box; max-width:794px; width:calc(100% - 28px); margin:18px auto 36px; background:white; padding:12mm; box-shadow:0 1px 8px rgba(0,0,0,.18); }
    .health-document * { box-sizing:border-box; overflow-wrap:anywhere; }
    .health-heading { border-bottom:2px solid #183229; padding-bottom:9px; margin-bottom:12px; }
    .health-heading h1 { font-size:22px; line-height:1.15; font-weight:700; color:#183229; margin:0 0 7px; }
    .health-meta { font-size:11px; color:#47534d; margin:7px 0 0; }
    .health-document .text-sm { font-size:12px !important; line-height:1.35 !important; }
    .health-document .text-xs { font-size:11px !important; line-height:1.3 !important; }
    .health-document .text-lg { font-size:16px !important; line-height:1.2 !important; }
    .health-document .text-2xl { font-size:22px !important; line-height:1.15 !important; color:#183229; }
    .health-document .print-card { border-radius:0 !important; padding:10px !important; margin:0 0 10px !important; box-shadow:none !important; }
    .health-document .print-card h3 { font-size:16px !important; margin:0; }
    .health-document .print-card .mt-3, .health-document .print-card .mt-4 { margin-top:8px !important; }
    .health-document .print-card .gap-3, .health-document .print-card .gap-4 { gap:8px !important; }
    .health-document .print-card .space-y-1 > * + * { margin-top:3px !important; }
    .health-document .print-card a { display:inline-block; max-width:100%; color:#183229; border-radius:0; padding:3px 5px; text-decoration:underline; }
    .health-document .print-card figure { background:white; border-radius:0; margin:0; }
    .health-document .print-card figure img { height:125px !important; width:100%; object-fit:contain !important; background:#f1f3f2; }
    .health-document .print-card figcaption { padding:5px 7px !important; }
    .health-document .print-card .grid { grid-template-columns:repeat(2,minmax(0,1fr)) !important; }
    .health-document .print-only { display:block !important; }
    .health-document .health-next-checks { border:1px solid #aeb4b1; padding:10px; margin:0 0 10px; }
    .health-next-checks h2 { font-weight:700; font-size:14px; margin:0 0 4px; }
    .health-next-checks ul { padding-left:20px; list-style:disc; font-size:12px; }
    .health-footer { font-size:10px; color:#47534d; border-top:1px solid #aeb4b1; padding-top:6px; margin-top:12px; }
    @media print {
      html, body { margin:0 !important; padding:0 !important; background:white !important; }
      .health-toolbar { display:none !important; }
      .health-document { width:auto !important; max-width:none !important; margin:0 !important; padding:0 !important; box-shadow:none !important; }
      .health-heading, .health-document .print-card, .health-next-checks, .health-footer { break-inside:avoid; page-break-inside:avoid; }
      .health-document h1, .health-document h2, .health-document h3, .health-document .font-semibold { break-after:avoid; page-break-after:avoid; }
      .health-document figure, .health-document li { break-inside:avoid; page-break-inside:avoid; }
      .health-document .print-card { print-color-adjust:exact; -webkit-print-color-adjust:exact; }
    }
  `;
  doc.head.append(style);

  const toolbar = doc.createElement("div");
  toolbar.className = "health-toolbar";
  const title = doc.createElement("strong");
  title.textContent = "HiveTag – Colony Health Check";
  const actions = doc.createElement("div");
  actions.className = "health-actions";
  const close = doc.createElement("button");
  close.textContent = "Close";
  close.addEventListener("click", () => preview.close());
  const print = doc.createElement("button");
  print.textContent = "Preparing report…";
  print.disabled = true;
  print.addEventListener("click", () => preview.print());
  actions.append(close, print);
  toolbar.append(title, actions);

  const documentBody = doc.createElement("main");
  documentBody.className = "health-document";
  const heading = doc.importNode(header, true);
  heading.removeAttribute("id");
  heading.classList.remove("hidden", "print-only");
  heading.classList.add("health-heading");
  const originalTitle = heading.querySelector(".text-2xl");
  if (originalTitle) {
    const h1 = doc.createElement("h1");
    h1.textContent = originalTitle.textContent;
    originalTitle.replaceWith(h1);
  }
  const meta = doc.createElement("p");
  meta.className = "health-meta";
  meta.textContent = [
    routeLabel ? "Assessment: " + routeLabel : "",
    "Generated: " + new Date().toLocaleString("en-GB"),
  ].filter(Boolean).join(" • ");
  heading.append(meta);
  const content = doc.importNode(source, true);
  content.removeAttribute("id");
  content.classList.remove("space-y-3");
  content.querySelectorAll(".no-print, button").forEach((node) => node.remove());
  content.querySelectorAll(".print-only").forEach((node) => node.classList.remove("hidden", "print-only"));
  if (results.nextChecks?.length) {
    const next = doc.createElement("section");
    next.className = "health-next-checks";
    const h2 = doc.createElement("h2");
    h2.textContent = "Recommended next checks";
    const list = doc.createElement("ul");
    for (const id of results.nextChecks) {
      const li = doc.createElement("li");
      li.textContent = qLabelById?.get(id) || id;
      list.append(li);
    }
    next.append(h2, list);
    // Place after the urgent note and print safety guidance, before the outcomes.
    const safetyBlock = content.querySelector(".health-print-safety");
    if (safetyBlock) safetyBlock.after(next);
    else content.prepend(next);
  }
  const footer = doc.createElement("div");
  footer.className = "health-footer";
  footer.textContent = "HiveTag • Educational inspection-support guidance";
  documentBody.append(heading, content, footer);
  doc.body.replaceChildren(toolbar, documentBody);
  const imageReady = [...documentBody.querySelectorAll("img")].map((img) => {
    img.loading = "eager";
    return img.decode().catch(() => undefined);
  });
  Promise.race([
    Promise.allSettled([...pending, ...imageReady, doc.fonts?.ready]),
    new Promise((resolve) => window.setTimeout(resolve, 8000)),
  ]).then(() => {
    if (!preview.closed) {
      print.disabled = false;
      print.textContent = "Print / Save PDF";
    }
  });
  preview.focus();
}
