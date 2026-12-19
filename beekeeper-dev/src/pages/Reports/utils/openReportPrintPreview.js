// Isolated, read-only print preview of the already loaded HiveTag report.
// No new database request, persistence or changes to report permissions.
const documentStyles = `
  @page { size: A4 landscape; margin: 10mm; }
  html, body { margin: 0; padding: 0; background: #ececec; }
  body { color: #111; font: 13px/1.3 Arial, Helvetica, sans-serif; }
  .report-preview-toolbar {
    position: sticky; top: 0; z-index: 10; display: flex; flex-wrap: wrap;
    align-items: center; justify-content: space-between; gap: 12px;
    padding: 12px 18px; background: #1a3329; color: white;
  }
  .report-preview-toolbar button {
    background: white; color: #1a3329; border: 1px solid #b8c4be;
    padding: 8px 14px; border-radius: 8px; font-weight: bold; cursor: pointer;
  }
  .report-preview-toolbar button:disabled { opacity: .6; cursor: wait; }
  .preview-actions { display: flex; gap: 8px; }
  .report-document { width: min(1120px, calc(100% - 28px)); margin: 18px auto 36px; }
  .report-document, .report-document * { box-sizing: border-box; }
  .report-document .preview-cover, .report-document .print-page {
    background: white; padding: 10mm; margin: 0 0 16px;
    box-shadow: 0 1px 8px rgba(0,0,0,.18);
  }
  .report-document .preview-cover { display: block !important; }
  .preview-cover > div { display: block !important; min-height: 0 !important; max-width: none !important; padding: 0 !important; }
  .preview-cover > div > div:first-child { text-align: left !important; }
  .preview-cover img { float: right; width: 56px !important; height: 56px !important; }
  .preview-cover h1 { font-size: 22px !important; margin: 4px 0 !important; }
  .preview-cover h2 { font-size: 15px !important; margin: 6px 0 !important; }
  .preview-cover h3 { font-size: 13px !important; margin: 0 0 5px !important; text-align: left !important; }
  .preview-cover p { font-size: 11px !important; margin: 3px 0 !important; }
  .preview-cover > div > div:nth-child(2) { padding: 8px !important; margin-top: 10px !important; border-radius: 0 !important; }
  .preview-cover > div > div:nth-child(2) > div { grid-template-columns: repeat(4, minmax(0,1fr)); gap: 4px 12px; font-size: 11px !important; }
  .preview-cover > div > div:nth-child(3) { margin-top: 8px !important; padding-top: 5px !important; text-align: left !important; }
  .report-document .print-page { font-size: 12px; line-height: 1.3; }
  .report-document .print-card, .report-document .print-summary-card {
    margin-bottom: 8px; padding: 8px !important; box-shadow: none !important;
    border-radius: 0 !important; border: 1px solid #aeb4b1 !important;
  }
  .report-document section.print-card { padding: 8px !important; }
  .report-document article { border-radius: 0 !important; padding: 8px !important; }
  .report-document .print-field { padding: 3px 5px !important; border-radius: 0 !important; }
  .report-document .print-page h2 { font-size: 17px !important; line-height: 1.2; color: #183229; }
  .report-document .print-page h3 { font-size: 14px !important; line-height: 1.2; }
  .report-document .print-page h4 { font-size: 12px !important; line-height: 1.2; }
  .report-document .print-page .text-3xl, .report-document .print-page .text-4xl { font-size: 19px !important; line-height: 1.2 !important; }
  .report-document .print-page .text-2xl { font-size: 16px !important; line-height: 1.2 !important; }
  .report-document .print-page .text-sm, .report-document .print-page .text-base { font-size: 12px !important; line-height: 1.25 !important; }
  .report-document .print-page .text-xs { font-size: 10.5px !important; line-height: 1.25 !important; }
  .report-document .print-page .p-3, .report-document .print-page .p-4, .report-document .print-page .p-5, .report-document .print-page .p-6 { padding: 6px !important; }
  .report-document .print-page .gap-2, .report-document .print-page .gap-3, .report-document .print-page .gap-4, .report-document .print-page .gap-6 { gap: 5px !important; }
  .report-document .print-page .mt-3, .report-document .print-page .mt-4, .report-document .print-page .mt-5, .report-document .print-page .mt-6, .report-document .print-page .mt-8, .report-document .print-page .mt-10 { margin-top: 6px !important; }
  .report-document .print-page .space-y-3 > * + *, .report-document .print-page .space-y-4 > * + *, .report-document .print-page .space-y-6 > * + * { margin-top: 6px !important; }
  .report-document .print-page .overflow-x-auto { overflow: visible !important; }
  .report-document table { width: 100%; border-collapse: collapse; table-layout: auto; font-size: 11px !important; line-height: 1.28; }
  .report-document th, .report-document td { border: 1px solid #aeb4b1 !important; padding: 5px 6px !important; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
  .report-document th { background: #dfe8e3 !important; color: #183229 !important; font-weight: 700; }
  .report-document td .text-xs { font-size: 10px !important; }
  .report-document .whitespace-nowrap { white-space: normal !important; }
  .report-document .print-photo { width: 100%; height: 85px !important; object-fit: contain !important; background: #f1f3f2; border-radius: 0 !important; }
  .report-document footer { display: flex !important; font-size: 10px !important; margin-top: 8px !important; padding-top: 4px !important; }
  @media print {
    html, body { margin: 0 !important; padding: 0 !important; background: white !important; }
    .report-preview-toolbar { display: none !important; }
    .report-document { width: auto !important; max-width: none !important; margin: 0 !important; padding: 0 !important; }
    .report-document .preview-cover, .report-document .print-page { padding: 0 !important; margin: 0 0 4mm !important; box-shadow: none !important; }
    .report-document .preview-cover { break-inside: avoid; page-break-inside: avoid; }
    /* Each major section after the first starts on a clean page. */
    .report-document .print-page + .print-page { break-before: page; page-break-before: always; }
    .report-document .print-page h2, .report-document .print-page h3, .report-document .print-page h4 { break-after: avoid; page-break-after: avoid; }
    .report-document .print-page > section > .print-card:first-child { break-after: avoid; page-break-after: avoid; }
    .report-document article, .report-document figure, .report-document .print-field, .report-document .print-summary-card { break-inside: avoid; page-break-inside: avoid; }
    /* Long records may continue, but their individual subject blocks stay together when possible. */
    .report-document article > div, .report-document article > div > div, .report-document footer { break-inside: avoid; page-break-inside: avoid; }
    .report-document article > div:first-child { break-after: avoid; page-break-after: avoid; }
    .report-document article.print-card + article.print-card { break-before: page; page-break-before: always; }
    .report-document table, .report-document tbody { break-inside: auto; page-break-inside: auto; }
    .report-document thead { display: table-header-group !important; }
    .report-document tfoot { display: table-footer-group !important; }
    .report-document tr, .report-document thead { break-inside: avoid; page-break-inside: avoid; }
    .report-document th, .report-document .print-brand-bar { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    .report-document .print-page [class~="sm:grid-cols-2"], .report-document .print-page [class~="md:grid-cols-2"], .report-document .print-page [class~="lg:grid-cols-2"] { grid-template-columns: repeat(2,minmax(0,1fr)) !important; }
    .report-document .print-page [class~="sm:grid-cols-3"], .report-document .print-page [class~="md:grid-cols-3"], .report-document .print-page [class~="lg:grid-cols-3"] { grid-template-columns: repeat(3,minmax(0,1fr)) !important; }
    .report-document .print-page [class~="sm:grid-cols-4"], .report-document .print-page [class~="lg:grid-cols-4"] { grid-template-columns: repeat(4,minmax(0,1fr)) !important; }
  }
`;

export function openReportPrintPreview(shell) {
  const cover = shell?.querySelector(":scope > .print-card");
  const sections = shell ? [...shell.querySelectorAll(".print-page")] : [];
  if (!cover || !sections.length) {
    window.alert("Please load your report before opening the print preview.");
    return;
  }

  const preview = window.open("", "_blank");
  if (!preview) {
    window.alert("Please allow pop-ups for HiveTag to open the print preview.");
    return;
  }
  // The new document contains only a snapshot of the visible account's
  // authorised report, not the running application or its authentication state.
  preview.opener = null;
  const doc = preview.document;
  doc.title = "HiveTag – Report Print Preview";
  doc.documentElement.lang = "en-GB";
  const base = doc.createElement("base");
  base.href = document.baseURI;
  const charset = doc.createElement("meta");
  charset.setAttribute("charset", "utf-8");
  doc.head.replaceChildren(charset, base);
  // Reuse the compiled Tailwind styles (including the Vite dev styles).
  // Do not copy scripts, app layout or inline styles from the report component.
  const stylesReady = [];
  document.head.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
    const copy = doc.importNode(node, true);
    if (node.tagName === "LINK") {
      copy.href = node.href;
      stylesReady.push(new Promise((resolve) => {
        copy.addEventListener("load", resolve, { once: true });
        copy.addEventListener("error", resolve, { once: true });
      }));
    }
    doc.head.append(copy);
  });
  const style = doc.createElement("style");
  style.textContent = documentStyles;
  doc.head.append(style);

  const toolbar = doc.createElement("div");
  toolbar.className = "report-preview-toolbar";
  const title = doc.createElement("strong");
  title.textContent = "HiveTag – Report Print Preview";
  const actions = doc.createElement("div");
  actions.className = "preview-actions";
  const close = doc.createElement("button");
  close.textContent = "Close";
  close.addEventListener("click", () => preview.close());
  const print = doc.createElement("button");
  print.textContent = "Preparing report…";
  print.disabled = true;
  print.addEventListener("click", () => preview.print());
  actions.append(close, print);
  toolbar.append(title, actions);

  const report = doc.createElement("main");
  report.className = "report-document";
  [cover, ...sections].forEach((node, index) => {
    const clone = doc.importNode(node, true);
    if (index === 0) {
      clone.classList.remove("hidden", "print:block");
      clone.classList.add("preview-cover");
    }
    clone.querySelectorAll(".no-print, .screen-only, button").forEach((item) => item.remove());
    clone.querySelectorAll("footer").forEach((footer) => footer.classList.remove("hidden"));
    clone.querySelectorAll("img").forEach((img) => { img.loading = "eager"; });
    report.append(clone);
  });
  doc.body.replaceChildren(toolbar, report);
  const imageReady = [...report.querySelectorAll("img")].map((img) =>
    img.decode().catch(() => undefined)
  );
  // A missing image or stylesheet must not leave the preview locked forever.
  Promise.race([
    Promise.allSettled([...stylesReady, ...imageReady, doc.fonts?.ready]),
    new Promise((resolve) => window.setTimeout(resolve, 8000)),
  ]).then(() => {
    if (!preview.closed) {
      print.disabled = false;
      print.textContent = "Print / save PDF";
    }
  });
  preview.focus();
}
