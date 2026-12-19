// src/pages/NFC/NFCInstructions.jsx
import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import logo from "../../assets/logo.svg";

export default function NFCInstructions() {
  useEffect(() => {
    document.title = "NFC Tag Setup • BeezKnees";
  }, []);

  const handlePrint = () => {
    openNfcPrintPreview();
  };

  return (
    <main className="p-6">
      <div className="max-w-3xl mx-auto bg-white rounded-lg shadow p-6 print:shadow-none print:p-0">
        <header className="mb-4 border-b pb-3">
          <h2 className="text-2xl font-bold">HiveTag NFC — Quick Start</h2>
          <p className="text-gray-600 mt-1">
            Use this page as a simple quick-start guide for setting up and using
            HiveTag NFC labels with both Android and iPhone.
          </p>
          <p className="text-xs text-gray-500 mt-1 no-print">
            Tip: Use your browser’s <strong>Print → Save as PDF</strong> to
            create a version you can share with your members or customers.
          </p>

          <button
            type="button"
            onClick={handlePrint}
            className="no-print mt-3 inline-flex items-center gap-1 rounded bg-blue-600 px-3 py-1 text-xs font-semibold text-white shadow hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
          >
            <span aria-hidden="true">🖨️</span>
            <span>Print this NFC setup card</span>
          </button>
        </header>

        <section id="nfc-print-content" className="space-y-6 text-sm leading-relaxed">
          <div>
            <h2 className="text-lg font-semibold mb-1">Before you start</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                HiveTag NFC is a <strong>Premium</strong> feature.
              </li>
              <li>
                Attach the NFC tag to a clean, dry part of the hive where your phone can easily reach it. You can also secure it with a small screw through the centre to prevent it coming loose.
              </li>
              <li>
                Open <strong>Scan NFC Tag</strong> in HiveTag to choose the
                correct setup method for your device.
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-semibold mb-1">
              Android setup (blank tag scan)
            </h2>
            <ol className="list-decimal pl-5 space-y-1">
              <li>
                Open <strong>Scan NFC Tag</strong> in HiveTag.
              </li>
              <li>
                In the <strong>Android setup</strong> section, tap{" "}
                <strong>Scan Blank NFC Tag</strong>.
              </li>
              <li>
                Hold the back of your Android phone against the blank NFC tag.
              </li>
              <li>
                If the tag is not linked yet, HiveTag will let you choose a hive
                and assign the tag.
              </li>
              <li>
                On future visits, scan the same tag again to jump straight into
                that hive’s inspection flow.
              </li>
            </ol>
          </div>

          <div>
            <h2 className="text-lg font-semibold mb-1">
              iPhone / iPad setup (write a HiveTag link)
            </h2>
            <ol className="list-decimal pl-5 space-y-1">
              <li>
                Open <strong>Scan NFC Tag</strong> in HiveTag.
              </li>
              <li>
                In the <strong>iPhone / iPad setup</strong> section, choose the{" "}
                <strong>Apiary</strong> and <strong>Hive</strong>.
              </li>
              <li>
                Tap <strong>Copy NFC Link</strong>.
              </li>
              <li>
                Open an NFC writing app on your iPhone or iPad, such as{" "}
                <a
                  href="https://apps.apple.com/gb/app/nfc-tools/id1252962749"
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 underline"
                >
                  NFC Tools
                </a>
                , and paste the copied HiveTag link into the app.
              </li>
              <li>
                Write the link to the NFC tag.
              </li>
              <li>
                Once written, you do not need the writing app again just to scan the tag —
                tapping the tag should open HiveTag directly.
              </li>
              <li>
                Next time you tap that tag with your iPhone, it will open the
                linked hive in HiveTag.
              </li>
            </ol>
          </div>

          <div>
            <h2 className="text-lg font-semibold mb-1">
              Reusing or reassigning a tag
            </h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Android:</strong> you can clear or relink a tag inside
                HiveTag by updating the hive linked to that tag ID.
              </li>
              <li>
                <strong>iPhone / iPad:</strong> you can clear the saved iPhone / iPad NFC
                status in HiveTag, then reuse the same physical tag by writing a new
                HiveTag link onto it.
              </li>
              <li>
                In most NFC writing apps, you can simply overwrite the existing
                link. If needed, erase the tag first and then write the new
                link.
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-semibold mb-1">Beekeeping tips</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Avoid opening hives in strong winds or when it’s below about{" "}
                10&nbsp;°C / 50&nbsp;°F.
              </li>
              <li>
                Use the <strong>Weather</strong> page in HiveTag to plan
                inspection days around calmer, warmer conditions.
              </li>
              <li>
                If a tag gets damaged, replace it and set up the new tag for the
                same hive.
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-semibold mb-1">Troubleshooting</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Make sure NFC is enabled on your phone if your device supports it.</li>
              <li>
                Hold the phone close to different parts of the tag, as antenna
                position varies by device.
              </li>
              <li>
                <strong>Android Web NFC</strong> works best in Chrome on Android.
              </li>
              <li>
                <strong>iPhone and iPad</strong> do not support browser-based Web
                NFC in the same way, so use the HiveTag link method instead.
              </li>
              <li>
                If an Android tag is already linked to another hive, open{" "}
                <strong>Manage NFC tags</strong> in HiveTag and clear or update
                the link before reassigning it.
              </li>
              <li>
                If your Android phone shows a system message such as{" "}
                <strong>“New tag collected”</strong> or{" "}
                <strong>“Empty tag”</strong>, reopen{" "}
                <strong>Scan NFC Tag</strong>, tap{" "}
                <strong>Scan Blank NFC Tag</strong>, and then tap the tag again.
              </li>
              <li>
                If an iPhone tag opens the wrong hive, clear the iPhone / iPad NFC
                status in HiveTag if needed, then rewrite the tag with the correct
                copied HiveTag link.
              </li>
            </ul>
          </div>
        </section>

        <footer className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-gray-500 no-print">
          <span>© {new Date().getFullYear()} BeezKnees — HiveTag NFC</span>
          <div className="flex gap-3">
            <Link to="/help#nfc" className="text-blue-600 hover:underline">
              More about NFC in Help →
            </Link>
            <Link to="/nfc/manage" className="text-blue-600 hover:underline">
              Manage Android NFC Tags →
            </Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
/* Standalone NFC setup card; the instructions are cloned from the page. */
function openNfcPrintPreview() {
  const source = document.getElementById("nfc-print-content");
  if (!source) return;
  const preview = window.open("", "_blank");
  if (!preview) {
    window.alert("Please allow pop-ups for HiveTag to open the print preview.");
    return;
  }
  preview.opener = null;
  const doc = preview.document;
  doc.title = "HiveTag – NFC setup card";
  doc.documentElement.lang = "en-GB";
  const charset = doc.createElement("meta");
  charset.setAttribute("charset", "utf-8");
  const base = doc.createElement("base");
  base.href = document.baseURI;
  const style = doc.createElement("style");
  style.textContent = `
    @page { size:A4 portrait; margin:12mm; }
    * { box-sizing:border-box; }
    html, body { margin:0; padding:0; background:#ececec; }
    body { font:13px/1.35 Arial, Helvetica, sans-serif; color:#111; }
    .nfc-toolbar { position:sticky; top:0; z-index:10; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; padding:12px 18px; background:#1a3329; color:white; }
    .nfc-actions { display:flex; gap:8px; }
    .nfc-toolbar button { font:inherit; background:white; color:#1a3329; border:1px solid #b8c4be; padding:8px 14px; border-radius:8px; font-weight:700; cursor:pointer; }
    .nfc-toolbar button:disabled { opacity:.6; cursor:wait; }
    .nfc-document { width:calc(100% - 28px); max-width:794px; margin:18px auto 36px; background:white; padding:12mm; box-shadow:0 1px 8px rgba(0,0,0,.18); overflow-wrap:anywhere; }
    .nfc-heading { display:flex; align-items:center; gap:12px; border-bottom:2px solid #183229; padding-bottom:10px; margin-bottom:12px; }
    .nfc-heading img { width:52px; height:52px; object-fit:contain; flex:none; }
    .nfc-heading h1 { font-size:22px; line-height:1.15; margin:0 0 5px; color:#183229; }
    .nfc-heading p { font-size:12px; margin:0; color:#47534d; }
    .nfc-instructions { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); align-items:stretch; gap:8px; }
    .nfc-instructions > div { min-width:0; border:1px solid #aeb4b1; padding:8px 10px; background:white; }
    .nfc-instructions > div:first-child, .nfc-instructions > div:last-child { grid-column:1/-1; }
    .nfc-instructions > div:nth-child(2), .nfc-instructions > div:nth-child(3) { border-top:3px solid #617f6f; }
    .nfc-instructions h2 { font-size:14px; margin:0 0 5px; line-height:1.2; color:#183229; }
    .nfc-instructions ul, .nfc-instructions ol { margin:0; padding-left:20px; font-size:12px; line-height:1.32; }
    .nfc-instructions li { margin:0 0 3px; }
    .nfc-instructions li:last-child { margin-bottom:0; }
    .nfc-instructions a { color:#183229; text-decoration:underline; }
    .nfc-footer { border-top:1px solid #aeb4b1; margin-top:11px; padding-top:6px; font-size:10px; color:#47534d; display:flex; gap:8px; flex-wrap:wrap; justify-content:space-between; }
    @media screen and (max-width:560px) {
      .nfc-document { padding:16px; }
      .nfc-instructions { grid-template-columns:minmax(0,1fr); }
    }
    @media print {
      html, body { margin:0; padding:0; background:white; }
      .nfc-toolbar { display:none !important; }
      .nfc-document { width:auto; max-width:none; margin:0; padding:0; box-shadow:none; }
      .nfc-heading, .nfc-instructions > div, .nfc-footer { break-inside:avoid; page-break-inside:avoid; }
      .nfc-instructions h2 { break-after:avoid; page-break-after:avoid; }
      .nfc-instructions li { break-inside:avoid; page-break-inside:avoid; }
      .nfc-instructions > div { print-color-adjust:exact; -webkit-print-color-adjust:exact; }
    }
  `;
  doc.head.replaceChildren(charset, base, style);

  const toolbar = doc.createElement("div");
  toolbar.className = "nfc-toolbar";
  const title = doc.createElement("strong");
  title.textContent = "HiveTag – NFC setup card";
  const actions = doc.createElement("div");
  actions.className = "nfc-actions";
  const close = doc.createElement("button");
  close.textContent = "Close";
  close.addEventListener("click", () => preview.close());
  const print = doc.createElement("button");
  print.textContent = "Preparing guide…";
  print.disabled = true;
  print.addEventListener("click", () => preview.print());
  actions.append(close, print);
  toolbar.append(title, actions);

  const documentBody = doc.createElement("main");
  documentBody.className = "nfc-document";
  const heading = doc.createElement("div");
  heading.className = "nfc-heading";
  const mark = doc.createElement("img");
  mark.src = logo;
  mark.alt = "HiveTag";
  const headingText = doc.createElement("div");
  const h1 = doc.createElement("h1");
  h1.textContent = "HiveTag NFC — Quick Start";
  const intro = doc.createElement("p");
  intro.textContent = "Setting up and using HiveTag NFC labels with Android and iPhone / iPad.";
  headingText.append(h1, intro);
  heading.append(mark, headingText);

  const content = doc.importNode(source, true);
  content.removeAttribute("id");
  content.className = "nfc-instructions";
  const footer = doc.createElement("div");
  footer.className = "nfc-footer";
  const copyright = doc.createElement("span");
  copyright.textContent = "© " + new Date().getFullYear() + " BeezKnees — HiveTag NFC";
  const website = doc.createElement("span");
  website.textContent = "www.beezknees.co.uk";
  footer.append(copyright, website);
  documentBody.append(heading, content, footer);
  doc.body.replaceChildren(toolbar, documentBody);

  Promise.race([
    mark.decode().catch(() => undefined),
    new Promise((resolve) => window.setTimeout(resolve, 4000)),
  ]).then(() => {
    if (!preview.closed) {
      print.disabled = false;
      print.textContent = "Print / Save PDF";
    }
  });
  preview.focus();
}
