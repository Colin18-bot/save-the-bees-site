// src/components/Layout.jsx
import React, { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import NavBar from "../components/NavBar";
import Sidebar from "../components/Sidebar";
import BackToTop from "../components/BackToTop";
import "../dashboard-order.css";
import bannerImage from "../assets/banner.webp";
import { supabase } from "../services/supabase";

// ✅ Legal/consent
import AnalyticsGate from "../pages/Legal/AnalyticsGate";
import GAReporter from "../pages/Legal/GAReporter";
import CookieBanner from "../pages/Legal/CookieBanner";

const Layout = ({ children }) => {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // ✅ Main scroll container ref (we scroll inside <main>, not window)
  const mainScrollRef = useRef(null);

  // Initial fetch
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData?.user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, avatar_url")
        .eq("user_id", userData.user.id)
        .maybeSingle();

      if (!alive) return;
      if (profile) {
        if (profile.display_name) {
          setDisplayName(profile.display_name);
          document.title = `BeezKnees – Welcome ${profile.display_name}`;
        }
        if (profile.avatar_url) {
          const bust = `${profile.avatar_url}${
            profile.avatar_url.includes("?") ? "&" : "?"
          }v=${Date.now()}`;
          setAvatarUrl(bust);
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  // 🔔 Listen for Settings broadcasts (instant Navbar refresh)
  useEffect(() => {
    const onProfileUpdated = (e) => {
      const detail = e?.detail || {};

      // Update avatar even if it's null/empty (clears cached image)
      if ("avatar_url" in detail) {
        const raw = detail.avatar_url;
        if (raw) {
          const busted = `${raw}${raw.includes("?") ? "&" : "?"}v=${Date.now()}`;
          setAvatarUrl(busted);
        } else {
          setAvatarUrl("");
        }
      }

      // Update display name; allow clearing to empty string
      if ("display_name" in detail) {
        const name = detail.display_name || "";
        setDisplayName(name);
        if (name) {
          document.title = `BeezKnees – Welcome ${name}`;
        }
      }
    };

    window.addEventListener("profile:updated", onProfileUpdated);
    return () => window.removeEventListener("profile:updated", onProfileUpdated);
  }, []);

  // Veterinary Medicines uses a dedicated print-only document rather than printing
  // the live app page. Keep the existing button/UI unchanged and redirect only its
  // window.print() action while the medicine register is open.
  useEffect(() => {
    if (location.pathname !== "/veterinary-medicines") return undefined;

    const originalPrint = window.print;

    window.print = () => {
      const rangeSelect = [...document.querySelectorAll("select")].find((select) =>
        [...select.options].some((option) => option.value === "five-years")
      );
      const searchInput = document.querySelector(
        'input[placeholder="Product, supplier, batch…"]'
      );

      const params = new URLSearchParams();
      params.set("range", rangeSelect?.value === "five-years" ? "five-years" : "all");
      if (searchInput?.value?.trim()) params.set("q", searchInput.value.trim());

      window.open(
        `/veterinary-medicines/print?${params.toString()}`,
        "_blank",
        "noopener,noreferrer"
      );
    };

    return () => {
      window.print = originalPrint;
    };
  }, [location.pathname]);

  return (
    <div className="min-h-screen md:h-screen md:min-h-0 md:overflow-hidden flex flex-col bg-yellow-500">
      {/* ✅ Loads GA only if the user has granted analytics consent */}
      <AnalyticsGate />
      <GAReporter /> {/* reports page_view on route changes when analytics is allowed */}

      <NavBar
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
        displayName={displayName}
        avatarUrl={avatarUrl}
      />

      {/* MAIN WRAPPER
          - On mobile: block layout (no flex), so sidebar width doesn’t fight with content
          - On md+: flex layout with sidebar on the left as before
      */}
      <div className="flex-1 relative overflow-hidden md:flex min-h-0">
        {/* Backdrop Blur when Sidebar is open on mobile */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/30 backdrop-blur-sm md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* Gold strip on the left (desktop only) */}
        <div className="w-12 bg-yellow-500 hidden md:block" />

        {/* Sidebar (desktop: in flow; mobile: fixed off-canvas) */}
        <div
          className={`fixed md:static top-0 left-0 z-40 w-64 bg-[#1a3329] text-white rounded-l-2xl overflow-y-auto scrollbar-none transform transition-transform duration-300 ${
            isMobileMenuOpen ? "translate-x-0 h-screen" : "-translate-x-full"
          } md:translate-x-0 md:h-auto`}
        >
          <Sidebar setIsMobileMenuOpen={setIsMobileMenuOpen} />
        </div>

        {/* Main Content */}
        <div className="md:flex-1 min-w-0 flex flex-col min-h-0">
          {/* Banner */}
          <div className="relative z-0 no-print">
            <img
              src={bannerImage}
              alt="Banner"
              className="w-full h-[350px] object-cover"
            />
          </div>

          {/* Page Content */}
          <main
            ref={mainScrollRef}
            className="flex-1 min-w-0 p-4 sm:p-6 overflow-auto bg-white z-10 max-w-full"
          >
            {children}
          </main>

          {/* ✅ Back to top
              - Uses <main> scrolling when available
              - Falls back to window scrolling if needed (handled inside BackToTop.jsx)
          */}
          <BackToTop
            containerRef={mainScrollRef}
            showAfter={100}
            minOverflow={200}
          />
        </div>
      </div>

      {/* Bottom strip */}
      <footer className="bg-yellow-500 h-16 w-full" />

      {/* Cookie banner mounted once, globally */}
      <CookieBanner />
    </div>
  );
};

export default Layout;
