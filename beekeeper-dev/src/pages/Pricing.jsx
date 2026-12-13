// src/pages/Pricing.jsx
import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "../services/supabase";

const PREMIUM_PRICE_TEXT = "£4.99 / month";
const SUPABASE_FUNCTIONS_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

function CheckIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M16.704 5.29a1 1 0 010 1.414l-7.2 7.2a1 1 0 01-1.414 0l-3-3a1 1 0 111.414-1.414L8.5 11.586l6.493-6.293a1 1 0 011.411-.003z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function PlanCard({
  title,
  price,
  description,
  features,
  disabled,
  onClick,
  cta,
  highlight = false,
  footnote,
  currentLabel = "Current Plan",
  busy = false,
}) {
  return (
    <div
      className={`relative rounded-2xl border bg-white shadow-sm p-6 flex flex-col ${
        highlight ? "ring-2 ring-amber-500" : "border-gray-200"
      }`}
    >
      {highlight && (
        <div className="absolute -top-3 left-6 rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold text-white shadow">
          Most Popular
        </div>
      )}

      <div className="mb-4">
        <h3 className="text-xl font-bold text-green-800">{title}</h3>
        {price && <p className="mt-1 text-2xl font-semibold text-gray-900">{price}</p>}
        <p className="mt-2 text-sm text-gray-600">{description}</p>
      </div>

      <ul className="mt-4 space-y-2 text-sm text-gray-700">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2">
            <span className="mt-0.5 text-green-600">
              <CheckIcon />
            </span>
            <span>{f}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <button
          type="button"
          onClick={onClick}
          disabled={disabled || busy}
          className={`w-full py-2 rounded-lg font-semibold transition ${
            disabled || busy
              ? "bg-gray-300 text-gray-600 cursor-not-allowed"
              : highlight
              ? "bg-green-700 hover:bg-green-800 text-white"
              : "bg-green-600 hover:bg-green-700 text-white"
          }`}
        >
          {disabled ? currentLabel : cta}
        </button>
      </div>

      {footnote && <p className="mt-3 text-xs text-gray-500">{footnote}</p>}
    </div>
  );
}

export default function Pricing() {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState(null);
  const [subscriptionLevel, setSubscriptionLevel] = useState("free");
  const [message, setMessage] = useState("");
  const [upgrading, setUpgrading] = useState(false);
  const [openingBilling, setOpeningBilling] = useState(false);

  useEffect(() => {
    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const { data: userData } = await supabase.auth.getUser();

      if (session?.user && userData?.user) {
        setUser(userData.user);
        const { data: profile } = await supabase
          .from("profiles")
          .select("subscription_level")
          .eq("user_id", userData.user.id)
          .maybeSingle();

        setSubscriptionLevel(profile?.subscription_level || "free");
      } else {
        setUser(null);
        setSubscriptionLevel("free");
      }
    })();
  }, []);

  // Handle messages coming back from protected routes or Stripe
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const messageParam = params.get("message");
    const canceled = params.get("canceled");
    const upgraded = params.get("upgraded");

    if (messageParam === "login_required") {
      setMessage("Please log in to access that page.");
    } else if (messageParam === "subscription_required") {
      setMessage("This feature is only available on a Premium plan.");
    } else if (upgraded === "1") {
      setMessage(
        "🎉 Your Premium subscription is active — thank you for supporting BeezKnees!"
      );
    } else if (canceled === "1") {
      setMessage(
        "Checkout was cancelled. No changes have been made to your subscription — you can restart the upgrade at any time."
      );
    } else {
      setMessage("");
    }
  }, [location.search]);

  const params = new URLSearchParams(location.search);
  const redirectParam = params.get("redirect");
  const backTarget = redirectParam || (user ? "/dashboard" : "/login");

  const isPremium = !!user && subscriptionLevel === "premium";

  const handleUpgrade = async () => {
    if (!user) {
      navigate("/login?redirect=/pricing");
      return;
    }

    try {
      setUpgrading(true);

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        navigate("/login?redirect=/pricing");
        setUpgrading(false);
        return;
      }
      const token = session.access_token;

      const priceId = import.meta.env.VITE_STRIPE_PRICE_ID_PREMIUM;

      const res = await fetch(`${SUPABASE_FUNCTIONS_BASE}/create-checkout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          plan: "premium",
          user_id: user.id,
          ...(priceId ? { price_id: priceId } : {}),
          success_path: "/dashboard?upgraded=1",
          cancel_path: "/pricing?canceled=1",
        }),
      });

      const txt = await res.text().catch(() => "");
      if (!res.ok) {
        console.error("create-checkout response:", txt);
        throw new Error(`Create checkout failed: ${txt || res.status}`);
      }

      const { url } = JSON.parse(txt || "{}");
      if (!url) throw new Error("No URL returned from create-checkout");
      window.location.href = url;
    } catch (err) {
      console.error(err);
      alert(err?.message || "Sorry, we couldn't start checkout. Please try again.");
      setUpgrading(false);
    }
  };

  const handleManageBilling = async () => {
    if (openingBilling) return;
    setOpeningBilling(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      navigate("/login?redirect=/pricing");
      setOpeningBilling(false);
      return;
    }
    const token = session.access_token;
    const returnUrl = window.location.origin + "/settings";
    const portalUrl =
      `${SUPABASE_FUNCTIONS_BASE}/create-billing-portal` +
      `?token=${encodeURIComponent(token)}` +
      `&return_url=${encodeURIComponent(returnUrl)}`;

    try {
      window.location.href = portalUrl;
    } catch (e) {
      console.error(e);
      alert("Could not open billing portal. Please try again.");
      setOpeningBilling(false);
    }
  };

  const lowerMessage = message.toLowerCase();

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      {/* Escape bar */}
      <div className="mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-sm px-3 py-2 rounded border border-gray-300 hover:bg-gray-50"
        >
          ← Back
        </button>

        {isPremium ? (
          <button
            type="button"
            onClick={handleManageBilling}
            disabled={openingBilling}
            className="text-sm px-3 py-2 rounded border border-gray-300 hover:bg-gray-50 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {openingBilling ? "Opening billing… ⏳" : "Manage billing"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate(backTarget, { replace: true })}
            className="text-sm px-3 py-2 rounded border border-gray-300 hover:bg-gray-50"
          >
            {user ? "Go to Dashboard" : "Continue without upgrading"}
          </button>
        )}
      </div>

      {/* Hero */}
      <header className="text-center mb-10">
        <h2 className="text-3xl md:text-4xl font-extrabold text-green-800 tracking-tight">
          Choose the right HiveTag plan for your apiary
        </h2>
        <p className="mt-3 text-gray-600">
          Start with free hive records, inspections, veterinary medicines and seasonal notes. Upgrade to Premium when you need unlimited apiaries and hives, advanced colony management, reports and optional NFC hive tags.
        </p>
      </header>

      {message && (
        <div
          className={`
      mb-8 rounded-lg px-4 py-3 text-center
      ${
        lowerMessage.includes("upgraded")
          ? "border border-green-300 bg-green-50 text-green-800"
          : lowerMessage.includes("cancel")
          ? "border border-amber-300 bg-amber-50 text-amber-800"
          : "border border-blue-200 bg-blue-50 text-blue-800"
      }
    `}
        >
          {message}
        </div>
      )}

      <div className="mb-8 rounded-xl border border-green-200 bg-green-50 p-5 text-center">
        <h3 className="text-lg font-bold text-green-900">
          Practical beekeeping records, built for UK beekeepers
        </h3>

        <p className="mt-2 text-sm text-green-800">
          Both plans include inspection history, Varroa observations, veterinary medicine records, treatment tracking, tasks, weather and the Asian Hornet Centre. Premium adds structured Feeding, complete Queen Records, Hive Health, guided Colony Health Check and advanced reporting.
        </p>
      </div>

      {/* Plans */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* FREE PLAN */}
        <PlanCard
          title="Free"
          price="£0"
          description="For beginners and small-scale beekeepers who want to keep organised hive records without a subscription."
          features={[
            "1 active apiary",
            "Up to 2 active hives",
            "Unlimited inspection records, including Varroa observations and optional brood and stores frame counts",
            "Veterinary Medicines — purchase, treatment, completion and unused-medicine disposal records",
            "Treatment calendar dates, overdue warnings and Veterinary Medicines Dashboard summary",
            "Tasks, reminders and logbook entries for individual hives or All Hives within an apiary",
            "Local weather forecasts and Seasonal Beekeeper Notes",
            "Calendar view, inspection history and hive archive",
            "Photo uploads with automatic optimisation for supported formats",
            "Core CSV data export from Settings",
            "Asian Hornet Centre — identification, lookalike comparisons, observations and official reporting guidance"
          ]}
          disabled={subscriptionLevel === "free" && !!user}
          busy={false}
          onClick={() => navigate(user ? "/dashboard" : "/register?redirect=/dashboard")}
          cta={user ? "Use Free plan" : "Get started — free"}
          footnote="No credit card required. Veterinary medicine record keeping is included; the dedicated Print / PDF medicine register is Premium."
          highlight={false}
          currentLabel="Current Plan"
        />

        {/* PREMIUM PLAN */}
        <PlanCard
          title="Premium"
          price={PREMIUM_PRICE_TEXT}
          description="Everything in Free, with unlimited apiaries and hives, advanced colony management, professional reports, finance tools and optional NFC hive identification."
          features={[
            "Unlimited apiaries and hives",
            "Hive Health with explainable health scores, trends, risks, confidence and recommended actions",
            "Dashboard Hive Health Overview and Timeline",
            "Guided Colony Health Check",
            "Queen Records with complete histories, introductions, splits, transfers, requeening and status changes",
            "Queenless colony plans, home-reared queen progress, swarms and colony unions",
            "Queen lifecycle events and follow-up dates in the Calendar",
            "Structured Feeding for one, several or all hives, with individual quantities and optional inspection links",
            "Sugar syrup recipe helper and Feeding history with Dashboard, report and export support",
            "Dedicated Veterinary Medicines Print / PDF register",
            "Year in the Apiary seasonal guide with monthly actions and infographic guides",
            "Apiary and Hive Siting Guides and step-by-step Inspection Guide",
            "Professional printable reports, filtered CSV exports and Excel workbooks",
            "Inventory, sales, expenses and Profit & Loss",
            "Apiary map markers for forage, water, risk and access notes",
            "Optional NFC tap-to-log inspections, quick-select and Dashboard summary",
            "Directly supports the continued development of HiveTag"
          ]}
          disabled={false}
          busy={upgrading || openingBilling}
          onClick={() => (isPremium ? handleManageBilling() : handleUpgrade())}
          cta={
            isPremium
              ? openingBilling
                ? "Opening billing… ⏳"
                : "Manage billing"
              : upgrading
              ? "Redirecting… ⏳"
              : "Upgrade to Premium"
          }
          highlight
          currentLabel="Current Plan"
          footnote="Billed monthly. Cancel anytime. All prices include VAT where applicable. NFC features require compatible devices and separately purchased tags."
        />
      </div>

      {/* Benefit strip */}
      <section className="mt-12 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5">
        <h2 className="text-xl font-bold text-green-800 mb-3">Tools to support your beekeeping throughout the year</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-sm text-gray-700">
          <li className="flex items-start gap-2">
            <span className="text-green-600 mt-0.5">
              <CheckIcon />
            </span>
            Structured inspections with photographs, notes and Varroa observations
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 mt-0.5">
              <CheckIcon />
            </span>
            Inspection history and individual or All Hives logbook entries
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 mt-0.5">
              <CheckIcon />
            </span>
            Free veterinary medicine records, treatment dates and overdue warnings
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 mt-0.5">
              <CheckIcon />
            </span>
            Premium structured Feeding records and syrup recipe helper
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 mt-0.5">
              <CheckIcon />
            </span>
            Premium Hive Health trends, risks and recommended actions
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 mt-0.5">
              <CheckIcon />
            </span>
            Premium Queen Records, queenless plans, swarms and colony unions
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 mt-0.5">
              <CheckIcon />
            </span>
            Tasks, reminders and calendar
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 mt-0.5">
              <CheckIcon />
            </span>
            Local weather forecasts and Seasonal Beekeeper Notes
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 mt-0.5">
              <CheckIcon />
            </span>
            Complete inspection history and archive
          </li>
          <li className="flex items-start gap-2">
            <span className="text-green-600 mt-0.5">
              <CheckIcon />
            </span>
            Browser access on phones, tablets and desktops
          </li>
        </ul>
      </section>

      {/* FAQ */}
      <section className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <h3 className="font-semibold text-green-900">Can I switch plans anytime?</h3>
          <p className="mt-2 text-gray-600">
            Yes. Upgrade or cancel whenever you like. If you cancel Premium, you’ll keep access until the end of your
            billing period.
          </p>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <h3 className="font-semibold text-green-900">Can I export my records?</h3>
          <p className="mt-2 text-gray-600">
            Both plans can export core account and hive records as CSV files in a ZIP from Settings. This is not a complete backup of every module or photograph. Premium adds printable reports, filtered CSV exports, Excel workbooks and the dedicated Veterinary Medicines Print / PDF register.
          </p>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <h3 className="font-semibold text-green-900">Are veterinary medicine records included in Free?</h3>
          <p className="mt-2 text-gray-600">
            Yes. Both plans include medicine purchase, treatment, completion and unused-medicine disposal records,
            treatment calendar dates and overdue warnings. Premium adds the dedicated Print / PDF register.
            HiveTag does not prescribe treatments, doses or durations; follow the relevant product instructions.
          </p>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <h3 className="font-semibold text-green-900">Do I need NFC tags to use HiveTag?</h3>
          <p className="mt-2 text-gray-600">
            No. HiveTag works in a modern web browser with an internet connection, without NFC tags.
            NFC is an optional Premium feature and requires a compatible device and separately purchased tags.
          </p>
        </div>
      </section>
    </div>
  );
}
