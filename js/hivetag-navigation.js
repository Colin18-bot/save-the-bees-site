/* HiveTag menu — separate from the site's shared script.js. */
(() => {
  "use strict";

  const desktopToggle = document.getElementById("hivetagNavToggleDesktop");
  const desktopPanel = document.getElementById("hivetagNavPanelDesktop");
  const mobileToggle = document.getElementById("hivetagNavToggleMobile");
  const mobilePanel = document.getElementById("hivetagNavPanelMobile");

  if (!desktopToggle || !desktopPanel || !mobileToggle || !mobilePanel) return;

  const desktopItem = desktopToggle.closest(".hivetag-nav-item");
  const mobileItem = mobileToggle.closest(".hivetag-nav-item");
  const desktopView = window.matchMedia("(min-width: 1101px)");
  const hoverDevice = window.matchMedia("(hover: hover) and (pointer: fine)");

  let desktopPinned = false;
  let hovered = false;

  function setExpanded(toggle, panel, open) {
    toggle.setAttribute("aria-expanded", String(open));
    panel.hidden = !open;
  }

  function positionDesktop() {
    const rect = desktopItem.getBoundingClientRect();
    const width = desktopPanel.offsetWidth;
    const left = Math.max(16, Math.min(rect.right - width, window.innerWidth - width - 16));
    desktopPanel.style.setProperty("--hivetag-panel-left", (left - rect.left) + "px");
    desktopPanel.style.setProperty("--hivetag-panel-height", Math.max(90, window.innerHeight - rect.bottom - 16) + "px");
  }

  function openDesktop() {
    if (!desktopView.matches) return;
    setExpanded(desktopToggle, desktopPanel, true);
    positionDesktop();
  }

  function closeDesktop(restoreFocus = false) {
    desktopPinned = false;
    setExpanded(desktopToggle, desktopPanel, false);
    if (restoreFocus) desktopToggle.focus();
  }

  desktopToggle.addEventListener("click", () => {
    if (!desktopPanel.hidden && desktopPinned) {
      closeDesktop();
    } else {
      desktopPinned = true;
      openDesktop();
    }
  });

  desktopItem.addEventListener("pointerenter", (event) => {
    if (!desktopView.matches || !hoverDevice.matches || event.pointerType !== "mouse") return;
    hovered = true;
    openDesktop();
  });

  desktopItem.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    hovered = false;
    if (!desktopPinned && !desktopPanel.contains(document.activeElement)) closeDesktop();
  });

  desktopItem.addEventListener("focusout", (event) => {
    if (!desktopItem.contains(event.relatedTarget)) {
      desktopPinned = false;
      if (!hovered) closeDesktop();
    }
  });

  desktopItem.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !desktopPanel.hidden) {
      event.preventDefault();
      event.stopPropagation();
      closeDesktop(true);
    } else if (event.key === "ArrowDown" && event.target === desktopToggle) {
      event.preventDefault();
      desktopPinned = true;
      openDesktop();
      desktopPanel.querySelector("a")?.focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (!desktopItem.contains(event.target)) closeDesktop();
  });

  desktopPanel.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeDesktop();
  });

  // The mobile accordion lives inside the existing slide-out navigation.
  mobileToggle.addEventListener("click", () => {
    setExpanded(mobileToggle, mobilePanel, mobilePanel.hidden);
  });

  mobileItem.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !mobilePanel.hidden) {
      event.preventDefault();
      event.stopPropagation();
      setExpanded(mobileToggle, mobilePanel, false);
      mobileToggle.focus();
    }
  });

  const drawer = document.getElementById("mobileMenu");
  const drawerButton = document.getElementById("openMobileMain");
  const drawerOverlay = document.getElementById("mobileMenuOverlay");
  if (drawer) {
    const syncDrawer = () => {
      const open = drawer.classList.contains("open");
      drawer.setAttribute("aria-hidden", String(!open));
      drawer.inert = !open;
      drawerButton?.setAttribute("aria-expanded", String(open));
      if (!open) {
        setExpanded(mobileToggle, mobilePanel, false);
        if (drawer.contains(document.activeElement)) drawerButton?.focus();
      }
    };
    drawerButton?.setAttribute("aria-controls", "mobileMenu");
    new MutationObserver(syncDrawer).observe(drawer, {
      attributes: true,
      attributeFilter: ["class"]
    });
    syncDrawer();
    mobilePanel.addEventListener("click", (event) => {
      if (event.target.closest("a")) {
        drawerButton?.focus();
        drawer.classList.remove("open");
        drawerOverlay?.classList.remove("open");
      }
    });
  }

  // VS Code Live Server serves physical .html files. Keep public links in the
  // existing extensionless SEO format; adapt only these links in local preview.
  if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
    for (const link of document.querySelectorAll(".hivetag-nav-panel a")) {
      const href = link.getAttribute("href");
      if (href.startsWith("/hivetag-")) {
        const [path, hash] = href.split("#");
        link.setAttribute("href", path + ".html" + (hash ? "#" + hash : ""));
      }
    }
  }

  desktopView.addEventListener("change", () => {
    hovered = false;
    closeDesktop();
    setExpanded(mobileToggle, mobilePanel, false);
    if (desktopView.matches && drawer) {
      drawer.classList.remove("open");
      drawerOverlay?.classList.remove("open");
    }
  });

  window.addEventListener("resize", () => {
    if (!desktopPanel.hidden && desktopView.matches) positionDesktop();
  });
})();
