// src/pages/Updates.jsx
import { useEffect } from "react";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import "dayjs/locale/en-gb"; // GB locale

dayjs.locale("en-gb");

// === MANUAL NOTES (edit these by hand) ===
const NOTES = [
  {
    version: "1.5.12",
    released_at: "2026-12-20T09:52:23Z",

    summary:
      "Improved the Reports Centre scope display and archived apiary and hive selection, making it clearer which records are included in generated and printed reports.",

    added: [],
    changed: [
      "Report scope now displays both the apiary and hive, including on printed reports and PDF output.",
      "Archived apiaries and hives are labelled when Include archived is selected."
    ],
    fixed: [
      "Archived apiaries and hives are hidden from the report dropdowns unless Include archived is selected.",
      "Unavailable selections reset automatically when archived records are excluded.",
      "Changing the report scope or archive setting requires a refresh before printing or exporting, so previously generated records cannot be presented under the wrong scope."
    ],
    removed: [],
    security: [],
    breaking: [],
    links: [
      { label: "Reports Centre", to: "/reports/print" }
    ],
    known_issues: []
  },

    {
    version: "1.5.11",
    released_at: "2026-12-19T19:43:30Z",

    summary:
      "Improved printing and PDF output across HiveTag, introducing cleaner, professionally formatted documents inspired by the Veterinary Medicines register. Also improved NFC setup reliability and corrected several layout issues.",

    added: [
      "Added dedicated print previews with Print / Save PDF controls across five areas of HiveTag.",
      "Added consistent HiveTag branding, document headings and print-friendly formatting.",
      "Added improved A4 portrait and landscape layouts appropriate to each document."
    ],

    changed: [
      "Reports Centre now produces cleaner, professionally formatted printable reports with improved pagination, table headings and spacing.",
      "Profit & Loss now produces a dedicated landscape financial statement with clearer presentation of income, expenditure and totals.",
      "Colony Health Check now produces a dedicated printable assessment with findings, recommendations and supporting guidance.",
      "Step-by-Step Inspections now produces a cleaner printable inspection guide with improved organisation and page breaks.",
      "NFC Setup Card now uses a professionally formatted layout with side-by-side Android and iPhone / iPad instructions.",
      "Improved consistency across printed documents while retaining existing report filters, records and export functionality."
    ],

    fixed: [
      "Corrected awkward page breaks that previously split information across multiple printed pages.",
      "Corrected alignment and unequal panel heights on the printable NFC Setup Card.",
      "Fixed continuous flickering on the NFC setup page caused by repeated loading of apiaries and hives.",
      "Fixed NFC hive selection behaviour when switching between apiaries, including apiaries without assigned hives.",
      "Removed the unintended Staging layout label from Queen Records on the production website."
    ],

    removed: [],
    security: [],
    breaking: [],

    links: [
      { label: "Reports Centre", to: "/reports/print" },
      { label: "Profit & Loss", to: "/reports/pnl" },
      { label: "Colony Health Check", to: "/bee-health" },
      { label: "Step-by-Step Inspections", to: "/inspections/step-by-step" },
      { label: "NFC Setup Card", to: "/nfc/instructions" },
      { label: "Set Up NFC Tags", to: "/nfc" },
      { label: "Queen Records", to: "/queens" }
    ],

    known_issues: [
      "Print appearance may vary slightly depending on browser and printer settings.",
      "Browsers may require pop-ups to be enabled to open dedicated print previews."
    ]
  },
  {
    version: "1.5.10",
    released_at: "2026-10-18T13:00:00Z",

    summary:
      "Expanded Weather and Seasonal Beekeeper Notes with four collapsible guidance sections shared by the Weather page and the optional Dashboard weather section. Improved forecast-aware advice, consistent units and default-apiary guidance for Free and Premium members.",

    added: [
      "Added four expandable Seasonal Beekeeper Notes sections: Important Weather Information, This Month’s Priorities, Practical Jobs Around the Apiary and Seasonal Knowledge.",
      "Added Expand All and Collapse All controls on both Weather and Dashboard, with significant warnings prioritised.",
      "Added more practical month-by-month advice, including hefting, mouseguards, apiary tidying, planting and equipment preparation.",
      "Added notices explaining how to choose a default apiary in Settings and when usable apiary coordinates are missing."
    ],

    changed: [
      "Weather and Dashboard now share the same structured seasonal guidance; the Dashboard weather section remains optional under Customise Dashboard.",
      "Seasonal recommendations can identify relevant forecast days and assess potential inspection opportunities using combined hourly conditions.",
      "Weather defaults to degrees Celsius and miles per hour; displayed advisory temperatures and winds follow the chosen units.",
      "Weather guidance refreshes periodically while the Weather page remains open.",
      "Improved default-apiary weather location selection and removed the automatic London-weather fallback for missing apiary coordinates.",
      "Restored the Dashboard weather section’s light styling while retaining the Weather page’s dark styling.",
      "Weather and Seasonal Beekeeper Notes continue to be available to both Free and Premium members.",
      "Sidebar release numbering updated to HiveTag 1.5.10."
    ],

    fixed: [
      "Reduced repetitive seasonal messages and corrected misleading links between airborne pollen counts and available bee forage.",
      "Improved handling of default-apiary saving failures and clearer instructions in Settings."
    ],

    removed: [
      "Removed the previous three-note-only Dashboard seasonal preview in favour of expandable advice within the existing optional weather section."
    ],

    security: [],
    breaking: [],

    links: [
      { label: "Weather", to: "/weather" },
      { label: "Dashboard", to: "/dashboard" },
      { label: "Settings", to: "/settings" },
      { label: "Help", to: "/help#weather-maps-photos" }
    ],

    known_issues: [
      "The application's JavaScript bundle remains above Vite's recommended 500 kB chunk size; this is a performance warning rather than a build failure.",
      "Location-specific warning relevance should be verified against the selected apiary before treating every provider warning as local."
    ]
  },
{
  version: "1.5.9",
  released_at: "2026-10-17T18:00:00Z",

  summary:
    "Introduced automatic photograph optimisation across HiveTag to reduce upload sizes, improve storage efficiency and preserve image quality suitable for everyday beekeeping records. Completed a comprehensive migration of historical inspection photographs, recovered previously inaccessible images and strengthened photograph upload reliability.",

  added: [
    "Added automatic photograph optimisation for new JPEG, PNG and WebP uploads, reducing file sizes before they are stored.",
    "Added image resizing with a maximum dimension of 1920 pixels and JPEG compression where appropriate, helping reduce unnecessary storage consumption.",
    "Extended photograph optimisation across inspections, apiaries, hives, Logbook records and profile photographs.",
    "Added updated Help guidance explaining automatic photograph optimisation, image quality, original photograph retention and upload troubleshooting."
  ],

  changed: [
    "New photographs are optimised automatically where supported, without requiring members to manually resize or compress their images.",
    "Improved photograph storage efficiency while retaining image quality suitable for normal inspection records.",
    "Existing inspection photograph galleries and historical records continue to work with optimised photographs.",
    "Completed the migration of 197 historical inspection photographs to smaller, optimised versions.",
    "Reduced the historical migration photograph dataset from approximately 891 MB to 118 MB, representing an estimated 87% reduction in file size.",
    "Reduced Production photograph Storage to approximately 400 MB following the migration and removal of verified redundant originals.",
    "Updated Help documentation to reflect the new photograph handling process.",
    "Sidebar release numbering updated to **HiveTag 1.5.9**."
  ],

  fixed: [
    "Improved photograph upload failure handling so upload problems are communicated more clearly to members.",
    "Corrected 19 historical photograph references across 15 inspection records where filenames containing the '#' character had caused photographs to become inaccessible.",
    "Verified that all 19 recovered historical photographs remain accessible in Storage.",
    "Verified that the repaired account has no remaining inspection photograph references pointing to missing Storage objects.",
    "Preserved existing inspection records and photograph associations throughout the historical photograph migration."
  ],

  removed: [
    "Removed 193 redundant original inspection photographs after confirming their optimised replacements were accessible and correctly referenced."
  ],

  security: [
    "Photograph optimisation retains existing member ownership and Storage access controls.",
    "Historical photograph migration and cleanup were restricted to verified files and their associated inspection records.",
    "No unrelated member photographs were intentionally removed during the migration."
  ],

  breaking: [],

  links: [
    { label: "Inspections", to: "/inspections" },
    { label: "New Inspection", to: "/inspections/new" },
    { label: "Apiaries", to: "/apiaries" },
    { label: "Hives", to: "/hives" },
    { label: "Logbook", to: "/logbook" },
    { label: "Help", to: "/help#weather-maps-photos" }
  ],

  known_issues: [
    "Photograph optimisation may reduce image resolution or apply additional compression. Members requiring full-resolution originals for detailed examination should retain copies on their own devices.",
    "Some image formats outside JPEG, PNG and WebP may not be automatically optimised.",
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.5.8",
  released_at: "2026-09-20T19:30:00Z",

  summary:
    "Introduced Premium Feeding as a structured colony-management record, with multi-hive recording, per-hive quantities, inspection links, contextual feeding guidance, a sugar-syrup recipe helper, inspection-history integration, Dashboard support and full reporting/export support.",

  added: [
    "Added **Premium Feeding** with dedicated Feeding history, Record Feeding and Edit Feeding screens.",
    "Added feed types for homemade sugar syrup, prepared/invert syrup, fondant/bee candy, pollen/protein feeds, frames of stores, dry sugar/candy board and Other.",
    "Added one, several or all-hive selection with either a shared quantity or different quantities for each selected hive.",
    "Added an optional **Related Inspection** for each hive in a Feeding event; linked Feeding appears inside that inspection while unlinked Feeding remains visible as its own colony record in the Inspection List.",
    "Added Thin / spring, Medium, Thick / autumn stores and Custom sugar-syrup strengths with an optional recipe helper. Custom recipes automatically display the sugar-bag slider and calculated water quantity.",
    "Added contextual Feeding guidance on the main Feeding page and within the recording form.",
    "Added automatic weather snapshot storage for Feeding records where apiary coordinates and weather data are available.",
    "Added a customisable **Recent Feeding** Dashboard panel for Premium members.",
    "Added Feeding to the Reports Centre, printable Activity report, dedicated Feeding CSV export and the Feeding worksheet in the complete Excel workbook."
  ],

  changed: [
    "Removed **Fed Bees** from new Logbook entry choices so structured Feeding is used for new records; historical Fed Bees Logbook entries remain preserved and editable.",
    "Feeding records can now be edited directly from Feeding history and Inspection List. Deselecting a hive while editing removes only that hive from the selected Feeding event.",
    "Dashboard customisation now includes a Premium **Recent Feeding** option.",
    "Help, Pricing and Premium Required information now describe the Feeding workflow and Premium benefits.",
    "Sidebar release numbering has been updated to **HiveTag 1.5.8**."
  ],

  fixed: [
    "Strengthened Feeding database validation so Custom syrup requires a valid water-per-kilogram value, sugar syrup requires a strength and pollen/protein feed requires its subtype.",
    "Fixed a multi-hive editing edge case so reducing a Feeding event to one selected hive retains that hive's own quantity instead of incorrectly falling back to the common amount.",
    "Fixed feed-type changes during Edit Feeding so sensible units update without overwriting the unit data originally loaded into the record.",
    "Verified Premium-only row-level security for Feeding create, read, update and delete operations, including protection against linking a hive to another hive's inspection."
  ],

  removed: [
    "Removed the BBKA spring-feeding example link from Feeding pages."
  ],

  security: [
    "Feeding remains protected by Premium-aware RLS and ownership checks at database level, including validation that any linked inspection belongs to the same user and hive."
  ],

  breaking: [],

  links: [
    { label: "Feeding", to: "/feeding" },
    { label: "Record Feeding", to: "/feeding/new" },
    { label: "Dashboard", to: "/dashboard" },
    { label: "Reports Centre", to: "/reports/print" },
    { label: "Help", to: "/help#feeding" },
    { label: "Premium", to: "/pricing" }
  ],

  known_issues: [
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.5.7",
  released_at: "2026-09-20T15:10:00Z",

  summary:
    "Refined Tasks and Logbook so the two areas are clearer to use, refreshed the New Task page, preserved historical Logbook data, and updated Help and release information to match the current workflow.",

  added: [],

  changed: [
    "Redesigned **New Task** into a clearer two-stage layout: choose the task first, then complete the task details.",
    "Task choices now use cleaner selectable cards, with the selected task clearly highlighted and **Save Task** retained as the main action.",
    "The Queen marking-colour reference on New Task is now shown only when **Requeen** is selected.",
    "Removed **Treatment** and **Requeen** from the choices offered when creating a new Logbook entry so the Logbook remains focused on general notes and observations.",
    "Simplified Help guidance for Tasks and Logbook so it describes the current system without legacy transition instructions.",
    "Sidebar release numbering has been updated to **HiveTag 1.5.7**."
  ],

  fixed: [
    "Existing historical Logbook entries are preserved, including older Treatment and Requeen entries, and remain available when editing legacy records.",
    "Verified that Tasks remain independent of Logbook categories and continue to export to the **Tasks** CSV and the **Tasks** worksheet in the complete Excel report.",
    "Verified that historical Logbook entries continue to be included in the **Logbook** report, CSV export and Excel worksheet because reporting loads the stored Logbook records without filtering out legacy entry types."
  ],

  removed: [],

  security: [],

  breaking: [],

  links: [
    { label: "New Task", to: "/todos/new" },
    { label: "Tasks", to: "/todos" },
    { label: "Logbook", to: "/logbook" },
    { label: "Reports Centre", to: "/reports/print" },
    { label: "Help", to: "/help" }
  ],

  known_issues: [
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.5.6",
  released_at: "2026-09-19T10:54:00Z",

  summary:
    "Improved Queen Records so inspections and Queen history now stay aligned when records are entered days later. Existing Queens can be established retrospectively without inventing unknown details, Queenless/transition context is visible against inspections, eggs can complete an active Queen transition, and historical inspection snapshots remain protected from later Queen changes. Queen printing, reports and exports have also been updated to match the new history rules.",

  added: [
    "Added **Establish Existing Queen** for colonies whose Queen history predates HiveTag Queen Records.",
    "Added support for an unknown Queen year, an explicitly **estimated** Queen year, unknown marking and unknown origin in retrospective Queen records.",
    "Added automatic reconciliation so a Queen established later with an earlier effective date can fill a previously missing Queen snapshot on qualifying inspections.",
    "Added dated **Queenless / transition context** to the Inspection List and Edit Inspection where a Queen process applied on the inspection date.",
    "Added a clear **Queen evidence at this inspection** state for older inspections containing Queen Seen or Eggs where no individual Queen record is linked.",
    "Added inspection-driven Queen lifecycle progress: Eggs can confirm an assigned Queen as **Laying** and complete an active introduction/replacement transition on the inspection date.",
    "Added inspection Queen context to Reports Centre printing and exports, including assigned Queen snapshots, Queenless/transition context and unlinked Queen evidence."
  ],

  changed: [
    "Queen lifecycle dates now follow the dated event/first-known date rather than the day the information happened to be entered into HiveTag.",
    "Queenless Colony Plans can be backdated when an earlier dated Queenless event is entered later.",
    "A saved historical Queen snapshot is protected from later lifecycle changes; a newer inspection can show Laying while an earlier inspection continues to show the earlier status such as Accepted.",
    "Queen Seen on its own records physical observation and contributes to Last Seen history but does not automatically prove that the Queen is laying.",
    "Once an assigned Queen is already established as Laying, later inspections containing Eggs remain normal inspection evidence and do not create repeated lifecycle events.",
    "Retrospective Queen establishment is disabled when a hive already has a current Queen, preventing duplicate current assignments.",
    "Queen year forms now say to leave the year blank if it is unknown; the **This Queen year is estimated** option is only relevant when a year has been entered.",
    "Reports and exports now distinguish **marking unknown** from a Queen known to be unmarked, and show when a Queen year is estimated.",
    "The combined Excel workbook now uses **Inspection Queen Context** for the historical Queen/Queenless/evidence worksheet.",
    "Updated Help guidance for retrospective Queens, delayed record entry, inspection evidence, Queenless context, historical snapshot protection and reporting.",
    "Sidebar release numbering has been updated to **HiveTag 1.5.6**."
  ],

  fixed: [
    "Fixed Queen information failing to appear on an existing inspection when the Queen record was added or backdated after the inspection had already been saved.",
    "Fixed Queenless Colony Plans appearing blank in the Inspection List because only individual Queen snapshots were previously displayed.",
    "Fixed edited inspection Queen evidence not invoking the Queen lifecycle update when Eggs were added later.",
    "Fixed an inspection-driven Queen update so the new inspection receives the resulting Laying snapshot without rewriting older inspection snapshots.",
    "Fixed retrospective Queen forms preloading an existing current Queen and then failing with a duplicate-assignment error.",
    "Fixed unknown retrospective Queen marking being displayed or exported as Unmarked.",
    "Fixed report output that omitted Queenless/transition and unlinked Queen-evidence history from inspection Queen context.",
    "Fixed Queen create/edit client parameters so existing Queen workflows continue to call the correct database functions after estimated-year support was added."
  ],

  removed: [],

  security: [
    "Restricted internal Queen reconciliation and historical-state helper functions from direct anonymous/authenticated client execution; they remain available only through the controlled lifecycle and database-trigger paths.",
    "Retrospective Queen creation continues to require an authenticated Premium member and verifies hive ownership before changing Queen history."
  ],

  breaking: [],

  links: [
    { label: "Queen Records", to: "/queens" },
    { label: "Inspections", to: "/inspections" },
    { label: "Reports Centre", to: "/reports/print" },
    { label: "Help", to: "/help" }
  ],

  known_issues: [
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.5.5",
  released_at: "2026-09-14T20:15:00Z",

  summary:
    "Introduced comprehensive Veterinary Medicines record keeping for Free and Premium members, with medicine purchase records, per-hive treatment tracking, inspection and Calendar integration, unused-medicine disposal records, a customisable Dashboard summary and a dedicated professional Print / PDF register for Premium members.",

  added: [
    "Added a dedicated **Veterinary Medicines** area for both Free and Premium members.",
    "Added veterinary medicine purchase records covering product, supplier, purchase date, batch, quantity purchased, optional expiry date and optional invoice/reference details.",
    "Added Record Holder details so the beekeeper or organisation responsible for the veterinary medicine records can be identified, with historical details preserved with the records they relate to.",
    "Added veterinary treatment recording for one or more hives, including treatment method, administration date, quantity used per hive, administrator, withdrawal information and user-entered product instructions.",
    "Added separate **One-off administration** and **Remains in hive** treatment modes, with planned removal/completion dates recorded only where the beekeeper enters them.",
    "Added per-hive treatment quantities so multi-hive treatments retain the quantity actually used in each hive rather than dividing a total across colonies.",
    "Added treatment cards to the most recent inspection for the hive on or before the treatment start date, keeping the treatment linked to that historical inspection after later inspections are added.",
    "Added Veterinary Medicine Calendar events for treatment starts, planned removal/completion dates, actual completion dates and overdue active treatments.",
    "Added recording of **unused medicine disposal**, including date, quantity disposed, route/method and optional notes, with support for multiple disposal events against the same medicine purchase.",
    "Added a dedicated A4 landscape **Veterinary Medicine Print / PDF register** for Premium members, designed specifically for professional browser printing and PDF saving.",
    "Added a **Veterinary Medicines** Dashboard panel showing medicine purchases, active hive treatments and overdue hive treatments, with the treatment counts following the selected Apiary and Hive filters.",
    "Added **Veterinary Medicines** to Customise Dashboard so members can show or hide the Dashboard panel.",
    "Added comprehensive Veterinary Medicines guidance to Help covering purchases, treatments, completion, inspection links, Calendar behaviour, disposal and record printing."
  ],

  changed: [
    "Veterinary medicine record keeping is available on both **Free and Premium** plans; the dedicated Veterinary Medicine Print / PDF register is a **Premium-only** feature.",
    "Pricing and Premium Required guidance now distinguish clearly between free veterinary medicine record keeping and Premium printing.",
    "The Veterinary Medicines Dashboard panel now sits directly beneath **Queen status** when both sections are enabled.",
    "Treatment completion/removal is kept separate from disposal: removing strips, trays or other treatment material that has already been administered is recorded as treatment completion, while the disposal register is for medicine that was not administered.",
    "Completed veterinary treatments remain visible on their linked inspection with a clear **COMPLETED** status rather than disappearing from the inspection history.",
    "Medicine register filtering and search are carried into the dedicated Print / PDF document, including the **All** and **Last 5 years** views.",
    "Veterinary medicine forms deliberately rely on beekeeper-entered product instructions and dates; HiveTag does not calculate or infer dose, treatment duration, withdrawal periods or planned removal dates.",
    "Sidebar release numbering has been aligned to **HiveTag 1.5.5**."
  ],

  fixed: [
    "Fixed veterinary treatment quantities so the value shown on an inspection and in the medicine register is the quantity used in that specific hive.",
    "Fixed completed treatments disappearing from their linked inspection after completion.",
    "Fixed treatment Calendar behaviour so busy days can be opened in a full-day view without losing the day context when viewing an individual event.",
    "Fixed overdue treatment handling so an active treatment is clearly highlighted after its user-entered planned completion date and resolves when completion is recorded.",
    "Fixed disposal recording so separate unused quantities can be disposed of on different dates instead of incorrectly restricting a medicine purchase to one disposal record.",
    "Fixed disposal records to require and display the quantity disposed alongside the date and route/method.",
    "Replaced the fragile live-page veterinary medicine print layout with a dedicated print document so medicine headings, administration sections, disposal sections and table rows paginate cleanly.",
    "Fixed duplicate Veterinary Medicines summaries on the Dashboard so only the customisable, filter-aware Dashboard panel is shown."
  ],

  removed: [
    "Removed the duplicate always-visible Veterinary Medicines panel that had been rendered separately at the bottom of the Dashboard.",
    "Removed the previous one-disposal-per-medicine restriction so legitimate partial disposal events can be recorded separately."
  ],

  security: [
    "Protected the dedicated Veterinary Medicine Print / PDF route so Free members cannot bypass the Premium restriction by opening the print URL directly.",
    "Veterinary medicine records continue to use the signed-in member's existing HiveTag data-access controls."
  ],

  breaking: [],

  links: [
    { label: "Veterinary Medicines", to: "/veterinary-medicines" },
    { label: "Dashboard", to: "/dashboard" },
    { label: "Help", to: "/help" },
    { label: "Pricing", to: "/pricing" }
  ],

  known_issues: [
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.5.4",
  released_at: "2026-09-12T18:00:00Z",

  summary:
    "Expanded Queen Records into a clearer colony-lifecycle workspace, adding full colony-union and swarm workflows, stronger Queenless-colony management, safer context-aware Queen progress, improved history preservation and a series of usability safeguards around Queen events and changes.",

  added: [
    "Added the redesigned **Queen Records** workspace with dedicated **Overview**, **Current Queen**, **Progress**, **Unite Colonies**, **Swarm**, **History**, and **Events & Changes** views.",
    "Added **Unite Colonies**, allowing two colonies to be combined while choosing which physical hive remains in use independently from which Queen remains.",
    "Added support for Queenright/Queenless, Queenless/Queenright, both-Queenless and both-Queenright colony unions while preserving historical Queen assignments and events.",
    "Added explicit outcomes for the Queen that does not remain when both colonies are Queenright: **Removed before union**, **Lost or killed during union**, or **Outcome unknown after union**.",
    "Added the improved **Record a Swarm** workflow with three outcomes: **Swarm lost / not recovered**, **Swarm recovered and returned to this hive**, and **Swarm recovered and placed in another hive or nucleus**.",
    "Added automatic transfer of a recovered swarm Queen when the swarm is placed into another empty hive or nucleus, while the original colony starts its replacement-Queen process.",
    "Added **Queen-cell position** to Queenless Colony Plans so beekeepers can record whether no cells, cups, emergency cells, supersedure cells, swarm cells or an uncertain Queen-cell type are present.",
    "Added a complete home-reared Queen progression from Queen cells through **Queen emerged**, **Mating outcome pending**, **Eggs observed** and **Laying queen confirmed**.",
    "Added automatic creation of the individual home-reared Queen record when **Queen emerged** is recorded, linking the new Queen to the existing colony process and hive assignment.",
    "Added context-sensitive Queen progress choices so HiveTag shows progress events relevant to the colony or Queen's current lifecycle position.",
    "Added clear success confirmations after Queen actions, with completed forms locked after saving to reduce accidental duplicate submissions."
  ],

  changed: [
    "Clarified that **Queenless** describes a colony state or managed process rather than the status of the former Queen.",
    "A Queen who is confirmed absent is now shown as **No longer present**, with the reason preserved separately in Queen History.",
    "**Queenless confirmed** now closes the former Queen assignment and opens a Queenless Colony Plan rather than assigning the status 'Queenless' to the former Queen.",
    "Queenless Colony Plans now retain the selected replacement route, Queen-cell position, next check date and lifecycle progress as one continuous managed process.",
    "When existing emergency, supersedure or swarm Queen cells are recorded, the replacement-route choices are now kept consistent with the Queen-cell position wherever appropriate.",
    "**Add a Queen** is treated as the first known Queen record for a hive. Once Queen history exists, later Queens are handled through the appropriate introduction or lifecycle workflow rather than silently replacing the earlier Queen.",
    "Queen event tiles now open their form and scroll directly to the start of it, making the action immediately visible on larger screens.",
    "Successful Queen event saves now scroll to a clear success message instead of leaving the member lower down the page near Recent changes.",
    "The surviving-hive selector in **Unite Colonies** is restricted to the two colonies selected for that union.",
    "The redundant physical hive from a colony union is archived as **Colony combined** while Queen and colony history remain available.",
    "Restoring or reusing an archived physical hive does not automatically reactivate its former Queen assignment or Queen process.",
    "Updated Queen History wording to separate a former Queen's status from the reason her assignment ended.",
    "Updated Help guidance to document the revised Queen Records navigation, union, swarm, Queenless and home-reared Queen workflows."
  ],

  fixed: [
    "Fixed **Queenless confirmed** incorrectly setting the former Queen's status to Queenless.",
    "Fixed **Laying queen confirmed** disappearing after **Eggs observed** even though the active Queen-rearing process still needed its final confirmation.",
    "Fixed Queen progress options allowing inappropriate backwards or unrelated lifecycle choices for the current Queen state.",
    "Fixed Queen History wording that could make a former Queen appear Queenless instead of showing that the colony had been confirmed Queenless.",
    "Fixed duplicate padlock icons appearing on **Add a Queen** when both the normal lifecycle lock and the additional Queen-history safeguard applied.",
    "Fixed Queen action tiles appearing to do nothing on desktop when their forms opened below the current viewport.",
    "Fixed post-save Queen actions dropping the member into Recent changes without a clear confirmation at the top of the completed action.",
    "Fixed colony-union selection paths that could otherwise allow the retained physical hive and retained Queen choices to be confused."
  ],

  removed: [],

  security: [
    "Restricted the new colony-union and swarm lifecycle database functions to authenticated members, with Premium entitlement still checked server-side.",
    "Restricted Queen progress execution so anonymous sessions cannot call the lifecycle function directly.",
    "Lifecycle functions use controlled server-side execution and ownership checks so members can only change their own colonies and Queen records."
  ],

  breaking: [],

  links: [
    { label: "Queen Records", to: "/queens" },
    { label: "Help", to: "/help" },
    { label: "Release Notes", to: "/updates" }
  ],

  known_issues: [
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.5.3",
  released_at: "2026-09-11T16:30:00Z",

  summary:
    "Improved Tasks and Hive Logbook records so apiary-wide All Hives entries behave consistently throughout HiveTag. All Hives records now appear alongside each individual hive within the same apiary, while inspection links remain restricted to the correct individual hive. Dashboard summaries, Reports Centre output, printing and exports now follow the same rules.",

  added: [
    "Added **All Hives** support throughout the Hive Logbook so one apiary-wide entry can be recorded once and displayed alongside every hive in that apiary.",
    "Added consistent **All Hives** handling to Tasks, including creation, editing, lists, Dashboard summaries and Reports Centre output.",
    "Added optional **Related Inspection** selection when creating or editing an individual-hive Task.",
    "Added Related Inspection support when editing existing Tasks, with the available inspections restricted to the selected hive.",
    "Added clear **All Hives** labelling to Dashboard recent records, Task lists, reports and exports."
  ],

  changed: [
    "When an individual hive is selected, Tasks and Logbook views now include records created directly for that hive plus applicable **All Hives** records from the same apiary.",
    "Tasks and Logbook entries recorded for **All Hives** cannot be linked to an inspection because each inspection belongs to one specific hive.",
    "Changing the Apiary, Hive or All Hives selection when creating or editing a record now clears a Related Inspection where the existing link would no longer be valid.",
    "Individual-hive Related Inspection choices are now limited to inspections belonging to that same hive.",
    "Dashboard Task and Logbook statistics and recent-record panels now follow the same apiary and hive filtering rules as the main lists.",
    "Reports Centre Task and Logbook sections now include applicable **All Hives** records when a specific hive is selected.",
    "Task and Logbook CSV exports now retain **All hives** labelling for apiary-wide records and leave Related Inspection blank where no individual-hive inspection applies.",
    "Updated Help guidance throughout HiveTag to explain All Hives Tasks, All Hives Logbook entries and Related Inspection behaviour."
  ],

  fixed: [
    "Fixed individual-hive Task filters excluding applicable **All Hives** tasks from the same apiary.",
    "Fixed Dashboard Task totals and recent Task lists so same-apiary **All Hives** tasks are included without leaking records between apiaries.",
    "Fixed Reports Centre filtering so inspection-linked Tasks and Logbook records cannot be pulled into a report for the wrong hive.",
    "Fixed report printing so a section heading and its introductory text are not left stranded at the bottom of a page while the associated content starts on the next page.",
    "Fixed inconsistent display of the internal Task hive value **ALL** so members now see the clearer label **All Hives**."
  ],

  removed: [],

  security: [],

  breaking: [],

  links: [
    { label: "Tasks", to: "/todos" },
    { label: "Hive Logbook", to: "/logbook" },
    { label: "Reports Centre", to: "/reports/print" },
    { label: "Help", to: "/help" }
  ],

  known_issues: [
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.5.2",
  released_at: "2026-09-10T19:36:00Z",

  summary:
    "Added optional brood and food-store frame counts to HiveTag inspections, allowing beekeepers to record the approximate quantity of brood and stores alongside the existing qualitative assessments. The new values are carried through inspection history, reports, printing and exports, with Hive Health able to highlight changes between inspections.",

  added: [
    "Added **Approx. Frames of Brood** to New Inspection and Edit Inspection, allowing an optional whole-number estimate from 0 to 30 frames.",
    "Added **Approx. Frames of Stores** to New Inspection and Edit Inspection, allowing an optional whole-number estimate from 0 to 30 frames.",
    "Added brood and stores frame counts to the **Inspection List** so recorded quantities can be reviewed alongside colony population, brood pattern and food-store assessment.",
    "Added brood and stores frame counts to **Detailed Inspection Records** in the Reports Centre.",
    "Added **frames_of_brood** and **frames_of_stores** to Inspection CSV exports and the combined Excel workbook.",
    "Added Hive Health comparison messages showing when approximate brood or stores frame counts have increased or decreased between consecutive inspections of the same hive."
  ],

  changed: [
    "Brood quantity and brood quality are now recorded separately: the approximate brood-frame count records quantity while **Brood Pattern** continues to describe brood quality and consistency.",
    "Food-store quantity and overall store assessment are now recorded separately: the approximate stores-frame count records quantity while **Food Stores** continues to provide the beekeeper's qualitative assessment.",
    "Inspection List information has been reordered so brood and stores information is grouped more logically before Queen information.",
    "Historical inspections remain fully compatible with the new fields. Existing records simply remain blank where brood or stores frame counts were not previously recorded.",
    "Hive Health uses the new frame counts for factual inspection-to-inspection trends only; they do not currently contribute to the calculated Hive Health score.",
    "Updated Help guidance to explain the purpose of brood and stores frame counts and how they differ from the existing qualitative inspection fields."
  ],

  fixed: [
    "Fixed report inspection comparisons so an inspection is compared with the previous inspection for the **same hive**, rather than potentially comparing records from different hives in multi-hive reports.",
    "Fixed numeric zero values in detailed reports so a genuine recording of **0 frames** is displayed as 0 rather than being treated as an unrecorded value."
  ],

  removed: [],

  security: [],

  breaking: [],

  links: [
    { label: "Inspections", to: "/inspections" },
    { label: "Reports Centre", to: "/reports/print" },
    { label: "Hive Health", to: "/hives" },
    { label: "Help", to: "/help" }
  ],

  known_issues: [
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.5.1",
  released_at: "2026-08-30T23:05:00Z",

  summary:
    "Introduced the new Asian Hornet Centre, giving all HiveTag members a dedicated field-first tool for identifying, photographing, recording and officially reporting suspected Yellow-legged Asian Hornet sightings. This release also adds private observation records, reporting reminders, lookalike comparisons, practical guidance, offline photo recovery and comprehensive mobile and accessibility improvements.",

  added: [
    "Added a dedicated **Asian Hornet Centre** for identifying, recording and reporting suspected Yellow-legged Asian Hornet sightings.",
    "Made the complete Asian Hornet feature available to **both Free and Premium members** with no feature restrictions.",
    "Added the field-first **See it. Snap it. Report it.** workflow with direct access to **Take Photo & Report**, identification and official reporting.",
    "Added guided Yellow-legged Asian Hornet identification covering the dark body, yellow-ended legs, orange face and broad orange/yellow abdominal band.",
    "Added an interactive identification checklist that provides cautious guidance without attempting to calculate a diagnostic probability or confirmation.",
    "Added **Compare Lookalikes**, including comparisons with the native European Hornet and other commonly confused UK insects.",
    "Added clear guidance that **European Hornets are native and should not be harmed or reported simply because they are hornets**.",
    "Added private Asian Hornet observation records containing photographs, date and time, GPS location, apiary association, number seen, behaviour, flight direction, suspected nest status, identification confidence and notes.",
    "Added support for up to **6 photographs per observation**, including separate compressed reporting copies suitable for uploading to the official reporting service.",
    "Added automatic GPS capture where available, with apiary and manual-location fallbacks where GPS cannot be obtained.",
    "Added an official reporting preparation screen with **Copy GPS**, **Copy Sighting Details** and downloadable reporting photographs.",
    "Added direct access to the official **Biological Records Centre Asian Hornet reporting service** while keeping the HiveTag observation record separate from the official report.",
    "Added manual **I HAVE REPORTED THIS** tracking so members can record when an observation has been officially submitted without HiveTag falsely assuming that opening the reporting service means a report was completed.",
    "Added optional storage of the official report reference after submission.",
    "Added **My Observations** with All, Needs Reporting, Reported and Apiary filtering plus paginated observation records.",
    "Added reporting reminders for completed observations marked **Possible** or **Suspected** that have not yet been recorded as officially reported.",
    "Added support for editing completed observations and adding additional photographs after the initial record has been created.",
    "Added safe permanent deletion of private observations and associated HiveTag photographs, with clear warning that deleting a HiveTag record does not withdraw an official report already submitted.",
    "Added recovery of unfinished Asian Hornet observation drafts so partially completed sightings can be continued or discarded.",
    "Added local device recovery of selected photographs using IndexedDB if connectivity is lost before the photographs have been uploaded to HiveTag.",
    "Added dedicated guidance covering **Behaviour at Hives**, **Identifying a Nest**, **Lifecycle**, **Monitoring**, **What Happens After Reporting**, and **Official Resources**.",
    "Added prominent nest-safety guidance warning members not to approach, disturb or attempt to remove a suspected Asian Hornet nest."
  ],

  changed: [
    "Asian Hornet reporting has been designed as an **emergency field workflow first and information library second**, prioritising rapid photography and official reporting.",
    "The Asian Hornet Centre now keeps private HiveTag observations clearly separate from official UK Asian Hornet reports.",
    "Identification terminology uses **Yellow-legged Asian Hornet** and **Vespa velutina** while retaining the familiar **Asian Hornet** name in navigation.",
    "Observation confidence is deliberately limited to **Unsure**, **Possible** and **Suspected**; members cannot mark their own observation as a confirmed Asian Hornet.",
    "The Asian Hornet Centre, identification workflow, observation forms, reporting screens, observation records and information pages have been extensively refined for mobile use.",
    "Keyboard navigation, visible focus indicators, touch-target sizing, screen-reader labelling, status announcements and warning semantics have been strengthened throughout the Asian Hornet Centre.",
    "Lookalike comparison controls are horizontally swipeable on smaller screens while keeping the visible scrollbar hidden.",
    "Offline photo recovery preserves the original sighting time when the photographs are later uploaded after reconnection."
  ],

  fixed: [
    "Improved mobile layout behaviour to prevent horizontal overflow across the Asian Hornet Centre and reporting workflow.",
    "Improved long GPS coordinates, location names, observation details and comparison text so they wrap correctly on narrow screens.",
    "Improved keyboard focus visibility across identification controls, reporting actions, observation cards, filters, guide links and destructive actions.",
    "Improved touch usability by providing appropriate mobile touch targets throughout the Asian Hornet workflow.",
    "Improved reporting photograph handling so prepared upload copies remain separate from the original private photographs.",
    "Improved unfinished-observation handling so resumed drafts continue the existing record rather than creating duplicate observations.",
    "Improved local photo recovery so successfully uploaded offline photographs are cleared from the device after the Supabase observation has been created."
  ],

  removed: [],

  security: [
    "Asian Hornet observations and photographs remain private to the signed-in member through owner-only Supabase Row Level Security and private storage policies.",
    "Photographs are stored in a private Asian Hornet storage bucket and displayed or downloaded using temporary signed URLs.",
    "Asian Hornet observation records do not become public incident records and are not automatically shared with the official reporting service.",
    "No Premium subscription check is applied to the Asian Hornet Centre so safety-critical identification and reporting functionality remains available to all members."
  ],

  breaking: [],

  links: [
    { label: "Asian Hornet Centre", to: "/asian-hornet" },
    { label: "Identify Asian Hornet", to: "/asian-hornet/identify" },
    { label: "Compare Lookalikes", to: "/asian-hornet/compare" },
    { label: "My Observations", to: "/asian-hornet/observations" },
    { label: "Official Resources", to: "/asian-hornet/resources" }
  ],

  known_issues: [
    "Final real-device testing of camera capture, mobile GPS and HTTPS behaviour will be completed on the deployed HiveTag environment.",
    "Offline photo recovery supports sightings where the Asian Hornet page is already available on the device; guaranteed cold-start operation from a fully closed browser while offline is not currently supported.",
    "Asian Hornet incident mapping, official UK incident data and apiary proximity alerts are planned for a future release and are not included in version 1.5.1.",
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.5.0",
  released_at: "2026-08-23T18:58:00Z",

  summary:
    "Added optional email preference controls throughout HiveTag, allowing members to record their choice during registration, respond to a one-time prompt where no preference has previously been recorded, and change their preference later in Settings. This release also strengthens the server-side protection and auditability of marketing consent records.",

  added: [
    "Added an optional **Keep me updated by email** choice during registration. The checkbox is not selected by default.",
    "Added a one-time email preference prompt for existing members where no previous marketing email choice has been recorded.",
    "Added an **Email communications** section in Settings where members can change their optional marketing email preference at any time.",
    "Added recorded consent information including the member's current choice, the source of that choice, the consent version and the date and time it was updated.",
    "Added Help guidance explaining optional marketing emails, registration choices, existing-member prompts, Settings controls and the distinction between optional and essential account communications."
  ],

  changed: [
    "Registration now securely carries an explicit marketing email preference into the member's HiveTag profile when the registration form has been used.",
    "Members who choose either Yes or No during registration will not subsequently be shown the existing-member email preference prompt.",
    "Changing an email preference in Settings now updates the protected consent record through server-side application logic rather than a direct browser profile update.",
    "Optional marketing email preferences are kept separate from essential account and service communications.",
    "Choosing not to receive optional marketing emails does not affect membership level, account access or HiveTag features."
  ],

  fixed: [],

  removed: [],

  security: [
    "Marketing email consent fields are now protected against direct modification by normal browser/client profile updates.",
    "Consent changes are processed through authenticated server-side logic and are associated with the signed-in member.",
    "New-registration consent is recorded through trusted database handling rather than relying on a later client-side profile update.",
    "Strengthened execution permissions on sensitive internal database functions so they cannot be called directly by anonymous or normal authenticated browser sessions."
  ],

  breaking: [],

  links: [
    { label: "Settings", to: "/settings" },
    { label: "Help", to: "/help" }
  ],

  known_issues: [
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.4.2",
  released_at: "2026-08-17T18:00:00Z",

  summary:
    "Expanded the Calendar with Queen lifecycle information and historical Hive Health assessments, added direct navigation from Calendar events into the relevant Queen Records, and refined the Sidebar navigation and Quick Create area.",

  added: [
    "Added **Queen** as a dedicated Calendar category with its own filter and colour.",
    "Added Queen lifecycle events and active Queen-process follow-up dates to the Calendar.",
    "Added historical **Hive Health** assessments to Inspection Calendar entries for Premium members, showing the colony assessment as it stood at that inspection.",
    "Added direct links from Queen Calendar events to the relevant Apiary, Hive and Queen Records view.",
    "Added automatic selection of the correct **Current Queen**, **Progress** or **History** view when opening a Queen event from the Calendar.",
    "Added visual highlighting of the exact Queen or Queen Progress record referenced by a Calendar event."
  ],

  changed: [
    "Refined the Sidebar navigation and Quick Create area to reduce duplication and make frequently used actions easier to reach.",
    "Queen lifecycle activity is now presented through the existing Calendar rather than requiring members to review Queen Records separately for every dated event.",
    "Hive Health information is shown inside the existing Inspection Calendar entry rather than creating additional Calendar events.",
    "Historical Hive Health assessments are calculated using only the inspection history available up to the selected inspection date, so later inspections do not alter the earlier assessment.",
    "Queen Calendar links now preserve the relevant Hive, Queen, lifecycle event or active Queen process so the correct record can be opened directly.",
    "Updated Help guidance to explain Queen Calendar events, Queen deep-links and historical Hive Health assessments."
  ],

  fixed: [
    "Fixed Premium Hive Health information not appearing in Calendar Inspection entries because the subscription profile was being checked against the wrong profile field.",
    "Fixed Queen Calendar events opening the general Queen Records page without identifying the relevant Queen or lifecycle record.",
    "Fixed Queen progress events such as **Emergency Queen cells started** and **Queen cells sealed** not opening and highlighting the relevant Progress entry.",
    "Fixed previous-Queen Calendar events not opening and highlighting the relevant Queen History record.",
    "Fixed the Inspection Calendar popup displaying **Inspection** twice in its heading."
  ],

  removed: [],

  security: [
    "Hive Health information shown through the Calendar remains restricted to Premium members.",
    "Existing retained read-only Queen Records access for downgraded members is unchanged."
  ],

  breaking: [],

  links: [
    { label: "Calendar", to: "/calendar" },
    { label: "Queen Records", to: "/queens" },
    { label: "Hive Health", to: "/hives" },
    { label: "Help", to: "/help" }
  ],

  known_issues: [
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},
{
  version: "1.4.1",
  released_at: "2026-08-08T23:00:00Z",
  summary:
    "Refined Queen lifecycle tracking, Hive Health assessment and subscription-state handling following the HiveTag 1.4.0 release. This update improves Queen history accuracy, separates seasonal guidance from colony risk, introduces a clear unassessed state for new hives, and fixes Premium access indicators on initial application load.",

  added: [
    "Added an **Unassessed** Hive Health state for hives that do not yet have any inspections, preventing a health score from being inferred where no inspection evidence exists.",
    "Added a separate **Seasonal Guidance** section within Hive Health so seasonal considerations can be shown without being treated as evidence of colony risk.",
    "Added support for explicit Queen sightings recorded through the **Virgin queen seen** lifecycle event when calculating a Queen's Last Seen date."
  ],

  changed: [
    "Hive Health now distinguishes between assessed and unassessed colonies rather than assigning a default score to hives with no inspection history.",
    "Seasonal context is now advisory only and no longer contributes to the Overall Risk level or risk source shown in Hive Health.",
    "Dashboard Hive Health totals now include an **Unassessed** count so new hives are not incorrectly classified as Healthy, Monitor or Attention.",
    "Queen Last Seen information now follows the individual Queen when she is transferred between hives rather than being restricted to sightings recorded in her current hive.",
    "The **Record Queen Progress** form now requires the member to explicitly select a progress event instead of preselecting a Queen outcome.",
    "Queen descriptions now correctly distinguish an **unmarked queen** from a colour-marked Queen throughout Queen Records and the Dashboard.",
    "Subscription indicators now react to subscription updates during the current session instead of depending solely on the value present when the navigation first renders.",
    "The Sidebar now waits for the member's subscription level to be confirmed during initial application loading rather than temporarily presenting unresolved Premium accounts as Free."
  ],

  fixed: [
    "Fixed new hives with no inspections incorrectly receiving a calculated Hive Health score and being shown as Monitor.",
    "Fixed brand-new hives with no Queen history being incorrectly counted as requiring Queen attention.",
    "Fixed seasonal context causing otherwise healthy colonies to display an Overall Risk of Monitor.",
    "Fixed a transferred Queen losing her previous Last Seen date when moved to another hive.",
    "Fixed a **Virgin queen seen** lifecycle event not updating the Queen's Last Seen date.",
    "Fixed unmarked queens being displayed as **unmarked-marked queen** in Queen Records.",
    "Fixed unmarked queens being displayed as **unmarked-marked** in Dashboard Queen summaries.",
    "Fixed Premium members briefly seeing Free-plan navigation, locked Premium features and the Upgrade Plan button when HiveTag was first loaded.",
    "Fixed the top navigation subscription badge remaining on **Free** after the member's Premium subscription had been confirmed.",
    "Fixed the Premium badge being hidden when a member did not have a display name configured."
  ],

  removed: [
    "Removed the use of seasonal context as a source of colony risk.",
    "Removed the automatic default Queen progress selection from the Record Queen Progress form."
  ],

  security: [
    "Premium route protection continues to verify subscription access directly against the member's Supabase profile.",
    "Subscription-state display changes do not alter Premium access rules or the retained read-only Queen-data permissions introduced in version 1.4.0."
  ],

  breaking: [],

  links: [
    { label: "Dashboard", to: "/dashboard" },
    { label: "Queen Records", to: "/queens" },
    { label: "Hive Health", to: "/hives" },
    { label: "Reports Centre", to: "/reports/print" },
    { label: "Help", to: "/help" }
  ],

  known_issues: [
    "The Free-plan path for an account that has never held any Queen Records has been code-reviewed but has not been tested with a dedicated staging account.",
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},

{
  version: "1.4.0",
  released_at: "2026-08-06T18:00:00Z",

  summary:
    "Introduced comprehensive Queen Records and colony lifecycle management, expanded the Reports Centre with Queen reporting and safer exports, added a customisable filter-aware Dashboard, strengthened archive and deletion integrity, and preserved read-only Queen access for members who downgrade from Premium.",

  added: [
    "Added a dedicated **Queen Records** area for recording current and previous queens, Queen references, years, marking colours, origins, notes and lifecycle history.",
    "Added Queen assignments so a Queen can be linked to the correct hive while preserving her earlier hive history.",
    "Added guided Queen workflows for recording splits, Queen transfers, purchased or introduced queens, virgin queens, frames of eggs, mating outcomes, Queenless colonies and requeening.",
    "Added Queen transition tracking with current status, next actions and due dates.",
    "Added Queen information to inspections through saved Queen snapshots, preserving what was known when each inspection was recorded.",
    "Added Queen status summaries to the Dashboard, including current queens, transitions and colonies requiring attention.",
    "Added Apiary and Hive filters to the Dashboard so statistics, recent records, Queen information and Premium intelligence can be reviewed for a selected location.",
    "Added **Customise Dashboard**, allowing members to choose which Dashboard sections are displayed and save those choices on their device.",
    "Added a redesigned three-step Reports Centre: **Build Your Report**, **Review Report**, and **Export & Print**.",
    "Added a dedicated **Queen Records** report containing current Queen positions, assignments, lifecycle events, active processes and inspection snapshots.",
    "Added Queen Records CSV export and Queen-specific Excel worksheets for Queens, assignments, events, processes and snapshots.",
    "Added read-only Queen Records and Queen-only reporting for Free members who retain Queen data after downgrading from Premium.",
    "Added coordinated archive and deletion handling across apiaries, hives, inspections, Queen Records, Queen assignments, Queen processes, Queen events, tasks and logbook entries.",
    "Added updated Help guidance covering Queen Records, Dashboard customisation, lifecycle workflows, archive behaviour and the redesigned Reports Centre."
  ],

  changed: [
    "Dashboard reporting links now carry the currently selected Apiary and Hive filters into the Reports Centre.",
    "Dashboard Queen information remains visible in read-only form to Free members who have retained Queen data.",
    "Reports, printing, CSV and Excel exports now use the same single dataset loaded during Step 1, ensuring all outputs match the reviewed report.",
    "Current Queen position is shown independently of the report date range, while historical assignments, events, processes and inspection snapshots follow the selected date filters.",
    "Free members with retained Queen data are restricted to Queen-only reports and exports; Inspections, Tasks, Logbook, NFC and business reporting remain Premium-only.",
    "The Sidebar now distinguishes full Premium access from retained read-only Queen access.",
    "The Dashboard customisation panel now labels retained Queen reporting as **Read only** rather than Premium.",
    "Archive and permanent-deletion wording has been updated throughout the application to reflect the actual coordinated lifecycle behaviour.",
    "Help documentation has been refreshed to match the current Queen, Dashboard, Reports, archive and access-control workflows."
  ],

  fixed: [
    "Fixed Queen history being lost or becoming misleading when a Queen moves between hives.",
    "Fixed inspection-linked Queen information changing retrospectively by preserving Queen snapshots with each inspection.",
    "Fixed linked inspection references being removed when related tasks or logbook entries are permanently deleted.",
    "Fixed Free members with retained Queen data being incorrectly locked out of their Queen history and Queen reports.",
    "Fixed Free retained-data users being able to access non-Queen report sections through previously saved Premium report selections.",
    "Fixed non-Queen CSV and Excel exports appearing for Free retained-data users.",
    "Fixed excessive blank space between selected sections in printed reports.",
    "Fixed Dashboard and Sidebar access indicators not refreshing consistently after subscription changes.",
    "Fixed report access checks failing open when subscription information could not be confirmed."
  ],

  removed: [
    "Removed access to non-Queen report sections and exports for Free members using retained Queen reporting.",
    "Removed forced page breaks between every selected printed report section."
  ],

  security: [
    "Strengthened Premium route protection so access is denied when subscription checks fail rather than allowing access by default.",
    "Added explicit retained-data checks before granting Free members access to Queen reporting.",
    "Restricted Queen lifecycle creation and editing to Premium members while preserving read-only access to existing data after downgrade.",
    "Maintained owner-only Supabase access controls across Queen Records, assignments, events and processes."
  ],

  breaking: [],

  links: [
    { label: "Dashboard", to: "/dashboard" },
    { label: "Queen Records", to: "/queens" },
    { label: "Reports Centre", to: "/reports/print" },
    { label: "Archive", to: "/archive" },
    { label: "Help", to: "/help" }
  ],

  known_issues: [
    "The Free-plan path for an account that has never held any Queen Records has been code-reviewed but has not been tested with a dedicated staging account.",
    "The application bundle remains larger than Vite's recommended 500 kB chunk size; this produces a build warning but does not prevent the application from building or running."
  ]
},

{
  version: "1.3.0",
  released_at: "2026-07-16T18:00:00Z",

  summary:
    "Introduced the new Hive Health intelligence system, simplified the inspection workflow, improved disease and varroa recording, strengthened Premium functionality, refreshed the Help system, and delivered numerous usability, stability and workflow improvements across HiveTag.",

  added: [
    "Added a completely redesigned **Hive Health** system providing explainable colony health scores, risk assessments, trends, confidence levels and recommended actions.",
    "Added **Hive Health Overview** and **Hive Health Timeline** panels to the Dashboard for Premium users.",
    "Added direct **Open Hive Health** access from the Inspection List after every inspection.",
    "Added explainable intelligence showing why HiveTag has generated particular recommendations.",
    "Added confidence scoring based on available inspection history.",
    "Added a comprehensive **Hive Health** section to the Help system.",
    "Added a new **Which HiveTag feature should I use?** quick-start guide to help new users understand the application."
  ],

  changed: [
    "Inspection workflow redesigned so Hive Health is now the primary follow-up after completing an inspection.",
    "Inspection summary cards now provide a concise overview using coloured status pills before opening Hive Health.",
    "Improved disease recording by separating Varroa from brood disease recording, reducing duplicate data entry.",
    "Updated Dashboard so Hive Health Overview and Timeline are available only to Premium users.",
    "Updated Reports Centre to better integrate Hive Intelligence and recommended actions.",
    "Updated Premium feature messaging throughout the application for greater consistency.",
    "Updated Help documentation to accurately reflect the current application and new workflows."
  ],

  fixed: [
    "Fixed duplicate Varroa recording between inspection fields and disease selection.",
    "Fixed legacy Inspection Insights workflow by consolidating intelligence into Hive Health.",
    "Fixed inconsistent Premium access across Dashboard and Inspection workflows.",
    "Improved Hive Health recommendations and risk prioritisation.",
    "Improved intelligence consistency across inspections, reports and dashboard views.",
    "Improved overall application stability and navigation following the Hive Health redesign."
  ],

  removed: [
    "Removed the standalone **Inspection Insights** workflow in favour of the unified Hive Health experience.",
    "Removed duplicate Varroa entries from disease recording.",
    "Removed obsolete inspection intelligence components no longer required by the new Hive Health architecture."
  ],

  security: [],

  breaking: [],

  links: [
    { label: "Dashboard", to: "/dashboard" },
    { label: "Hive Health", to: "/hives" },
    { label: "Inspections", to: "/inspections" },
    { label: "Reports Centre", to: "/reports/print" },
    { label: "Help", to: "/help" },
    { label: "Pricing", to: "/pricing" }
  ],

  known_issues: [
    "Hive Health intelligence is based on recorded inspection data and becomes increasingly accurate as additional inspections are completed.",
    "Health scores are intended to support beekeeper decision-making and should always be considered alongside physical hive inspections.",
    "Future releases will continue expanding long-term trend analysis and colony intelligence."
  ]
},

  {
  version: "1.2.0",
  released_at: "2026-06-25T18:00:00Z",

  summary:
  "Completely redesigned the Reports Centre into a professional reporting suite with executive summaries, grouped inspection intelligence, photo galleries, persistent report filters, enhanced sharing and significantly improved printable reports.",

  added: [
  "Added a completely redesigned **Professional Print Report** layout with a modern document-style presentation.",
  "Added **Executive Summary** section providing an overview of the selected report.",
  "Added **Inspection Timeline** showing inspections in chronological order.",
  "Added grouped **Inspection Intelligence** so insights are organised by inspection date rather than individual alert cards.",
  "Added **Colony Health Score** calculations to provide a quick assessment of inspection results.",
  "Added automated **Recommendations** generated from inspection data.",
  "Added **Photo Timeline** displaying inspection photographs alongside their inspection dates.",
  "Added full-screen **Photo Gallery** with swipe-friendly viewing for inspection photographs.",
  "Added image **Download** support from the gallery.",
  "Added **Share Inspection** support using the browser's native sharing capabilities where available.",
  "Added automatic report filter persistence so selected apiaries, hives and date ranges are restored after refreshing or returning to the page.",
  "Added automatic regeneration of previously viewed reports after page reload."
  ],

  changed: [
  "Completely redesigned the report layout to provide a cleaner, more professional printable document.",
  "Inspection insights are now grouped into a single intelligence section for each inspection, making reports significantly easier to read.",
  "Reorganised inspection records into collapsible sections to reduce excessive scrolling.",
  "Improved photo presentation with dedicated gallery viewing while retaining inline thumbnails within reports.",
  "Improved report navigation and readability across desktop and mobile devices.",
  "Updated report sharing to provide graceful fallbacks when native browser sharing is unavailable.",
  "Improved report generation workflow by preserving user selections between sessions."
  ],

  fixed: [
  "Fixed report filters resetting after refreshing the page or returning from another browser tab.",
  "Fixed image downloads previously opening a new browser tab instead of downloading directly.",
  "Fixed duplicate gallery controls appearing within expanded inspection records.",
  "Fixed inconsistent sharing behaviour by providing clipboard fallbacks when native browser sharing is unavailable.",
  "Improved report stability when returning from gallery or download actions.",
  "Improved desktop report layout consistency and overall presentation."
  ],

  removed: [
  "Removed duplicate gallery controls from detailed inspection records.",
  "Removed unnecessary repeated inspection insight cards in favour of grouped intelligence summaries."
  ],

  security: [],

  breaking: [],

  links: [
  { label: "Reports Centre", to: "/reports/print" },
  { label: "Inspections", to: "/inspections" },
  { label: "Dashboard", to: "/dashboard" },
  { label: "Pricing", to: "/pricing" }
  ],

  known_issues: [
  "Native browser sharing depends on browser and operating system support. When unavailable, HiveTag automatically provides a copy-to-clipboard fallback.",
  "Large inspection reports containing many photographs may take slightly longer to generate on older mobile devices.",
  "Hive Intelligence analysis is currently based on recorded inspection data only. Future releases will introduce trend analysis across multiple inspections and enhanced colony intelligence."
  ]
  },

 {
  version: "1.1.6",
  released_at: "2026-05-03T22:00:00Z",

  summary:
    "Completed full inspection workflow integration including Insights, task/log linking, improved weather handling, and manual inspection linking across the app.",

  added: [
    "Added new **Inspection Insights** detail screen for Premium users.",
    "Added smart insight detection for swarm risk, queen issues, colony strength, low stores, varroa and disease concerns.",
    "Added suggested kit prompts for next inspection visits (e.g. supers, feeders, nuc boxes, monitoring kits, test frames).",
    "Added insight-based actions to create pre-filled follow-up tasks and logbook entries.",
    "Added persistent database linking between inspections, tasks and logbook entries using `inspection_id`.",
    "Added task and logbook counts with quick navigation directly on Inspection List cards.",
    "Added manual **'Related Inspection' dropdown** when creating tasks outside of Insights.",
    "Added dynamic inspection lookup filtered by apiary/hive in New Task screen.",
    "Added ability to link tasks to inspections even when created manually or from Seasonal Guide.",
    "Added return-to-inspection behaviour when tasks are created from Insights.",
    "Added highlight-based navigation between inspections, tasks and logbook entries.",
    "Added safe archive flow to include linked tasks and logbook entries.",
    "Added detection of linked records before delete actions with user confirmation.",
    "Added support for JSON-based derived weather storage with proper UI formatting."
  ],

  changed: [
    "Updated Inspection List cards to display insight badges, suggested kit prompts and linked record counts.",
    "Updated Inspection List to correctly display derived weather from JSON or fallback values.",
    "Updated inspection insight logic to prevent false 'queen issue' warnings when queen data is not recorded.",
    "Updated New Task flow to support both automatic (Insights) and manual inspection linking.",
    "Updated New Task to reset inspection linkage when apiary or hive changes.",
    "Updated Inspection Edit screen to preserve and display derived weather correctly.",
    "Updated archive behaviour so inspections, tasks and logbook entries are always kept in sync.",
    "Updated navigation so linked records open in filtered list views with highlight support.",
    "Updated Premium feature gating for Inspection Insights.",
    "Updated Seasonal Guide task creation to optionally link to inspections."
  ],

  fixed: [
    "Fixed false 'Possible queen issue' insight when no queen data was recorded.",
    "Fixed tasks not appearing on Inspection List when created outside of Insights.",
    "Fixed missing `inspection_id` when creating tasks manually.",
    "Fixed archive flow not including linked tasks in some cases.",
    "Fixed inconsistent linking caused by relying on notes instead of proper database relationships.",
    "Fixed navigation inconsistencies between Inspection Insights, Tasks and Logbook.",
    "Fixed derived weather display inconsistencies across pages.",
    "Improved inspection-to-task linking reliability across all entry points."
  ],

  removed: [
    "Removed reliance on note-based linking between inspections, tasks and logbook entries.",
    "Removed inconsistent archive logic that did not include all linked records.",
    "Removed assumption that tasks must be created via Insights to be linked."
  ],

  security: [],

  breaking: [],

  links: [
    { label: "Inspections", to: "/inspections" },
    { label: "New Inspection", to: "/inspections/new" },
    { label: "Tasks", to: "/todos" },
    { label: "New Task", to: "/todos/new" },
    { label: "Logbook", to: "/logbook" },
    { label: "New Logbook Entry", to: "/logbook/new" },
    { label: "Pricing", to: "/pricing" }
  ],

  known_issues: [
    "Inspection Insights are based on recorded data and do not account for intentionally skipped inputs.",
    "Older tasks and logbook entries created before inspection linking was introduced will not be automatically associated.",
    "Suggested kit prompts are advisory and should be validated against real apiary conditions.",
    "Manual inspection linking requires user selection when not created from Insights."
  ]
},
  {
  version: "1.1.5",
  released_at: "2026-05-02T18:00:00Z",
  summary:
    "Added the new Premium Year in the Apiary seasonal guide, with monthly infographic guidance, practical checklists, and direct task creation from seasonal actions.",

  added: [
    "Added new **Year in the Apiary** Premium seasonal guide page.",
    "Added all 12 monthly beekeeping infographic guides into the app.",
    "Added month selector so users can quickly switch between January to December guidance.",
    "Added full-screen infographic viewer with previous/next month navigation.",
    "Added practical monthly action checklists.",
    "Added individual **+ Add task** buttons for each seasonal action.",
    "Added structured task metadata for seasonal actions, including category, priority, source and seasonal month."
  ],

  changed: [
    "Updated Seasonal Guide actions from plain text into structured task-ready data.",
    "Updated New Task flow so seasonal guide actions pre-fill the task title and source information.",
    "Updated Tasks list to display seasonal task badges for priority, category and month.",
    "Updated Edit Task so seasonal task category and priority can be viewed and edited.",
    "Updated Premium Required messaging to mention the Year in the Apiary seasonal guide.",
    "Updated Pricing content to include the Year in the Apiary seasonal guide as a Premium benefit."
  ],

  fixed: [
    "Fixed full-screen guide viewer layering so the infographic opens above the desktop navigation.",
    "Fixed React rendering issues caused by converting checklist actions from text into structured objects.",
    "Fixed duplicate/obsolete checklist-level Add Task behaviour by using individual task buttons instead."
  ],

  removed: [
    "Removed the generic Add Task button from the Practical Checklist section because each action now has its own task button."
  ],

  security: [],

  breaking: [],

  links: [
    { label: "Seasonal Guide", to: "/seasonal-guide" },
    { label: "Tasks", to: "/todos" },
    { label: "New Task", to: "/todos/new" },
    { label: "Pricing", to: "/pricing" },
    { label: "Dashboard", to: "/dashboard" }
  ],

  known_issues: [
    "Seasonal guide tasks still require the user to select an apiary and hive, or All Hives, before saving.",
    "Checklist tick boxes are for quick planning only and are not currently saved between sessions.",
    "Task filtering by category, priority or seasonal month may be added in a future update."
      ]
  },
  {
  version: "1.1.4",
  released_at: "2026-04-29T18:00:00Z",
  summary:
    "Premium access rules updated across BeezKnees so Free and Premium plans are clearer, locked features are shown consistently, and protected routes now prevent direct URL access to Premium-only tools.",

  added: [
    "Added Premium gating for **Colony Health Check**, **Apiary Siting Guide**, **Hive Siting Guide**, and **Step-by-step Inspection Guide**.",
    "Added Premium gating for **Apiary Map Markers**.",
    "Added Premium gating for **Reports & Export**.",
    "Added Premium gating for **Inventory**, **Sales**, **Expenses**, **Profit & Loss**, **New Inventory**, **New Sale**, and **New Expense**.",
    "Added protected route checks so Premium-only pages cannot be accessed by typing the URL directly."
  ],

  changed: [
    "Updated sidebar links so Free users see locked Premium feature buttons instead of normal access links.",
    "Updated Dashboard **Open Reports & Export** access so it follows the new Premium-only rules.",
    "Updated pricing content so Free and Premium plan features now match the actual feature access rules.",
    "Updated guide buttons across Apiary, Hive and Inspection pages so locked Premium tools are shown consistently."
  ],

  fixed: [
    "Fixed cases where Free users could still reach Premium-only pages by entering the route manually.",
    "Fixed inconsistent locked-link behaviour where some buttons went to Pricing and others used the Premium-required flow.",
    "Fixed Premium plan checks using the correct `profiles.user_id` lookup."
  ],

  removed: [],

  security: [
    "Strengthened client-side route protection for Premium-only tools and reporting pages."
  ],

  breaking: [],

  links: [
    { label: "Pricing", to: "/pricing" },
    { label: "Dashboard", to: "/dashboard" },
    { label: "Apiaries", to: "/apiaries" },
    { label: "Hives", to: "/hives" },
    { label: "Inspections", to: "/inspections" },
    { label: "Reports", to: "/reports/print" },
    { label: "Inventory", to: "/inventory" }
  ],

  known_issues: [
    "Locked feature buttons are intentionally still visible to Free users so they can see what Premium unlocks.",
    "Server-side database access is still governed separately by Supabase RLS and app policies."
  ]
  },
  {
  version: "1.1.3",
  released_at: "2026-03-27T14:30:00Z",
  summary:
    "NFC setup has been fully unified across Android and iPhone / iPad, with improved visibility of NFC status across the app and the ability to enable or clear iPhone NFC directly from the setup screen.",

  added: [
    "Added a new **iPhone / iPad NFC link flow** using **/nfc/open?hive_id=...**, allowing HiveTag links to be written directly to NFC tags for Apple devices.",
    "Added **Copy NFC Link** generation so iPhone / iPad users can copy the correct hive link without typing it manually.",
    "Added a new **NFC open route** that redirects straight into **New Inspection** for the linked hive.",
    "Scan NFC Tag now includes a new **iPhone / iPad setup card** with Apiary + Hive selection and link generation.",
    "Added **iPhone NFC status tracking** (`nfc_link_enabled`) to distinguish iPhone-linked hives from Android tag-based hives.",
    "Added **Clear iPhone NFC status** button in the setup screen, allowing users to remove iPhone NFC from a hive without affecting Android tags."
  ],

  changed: [
    "Reworked **Scan NFC Tag** into a single NFC setup hub covering both **Android** and **iPhone / iPad** methods.",
    "Updated NFC wording across the app so Android tag scanning and iPhone link-writing are clearly explained as separate setup methods.",
    "Updated **NFC Setup Card** instructions to include both Android blank-tag scanning and iPhone / iPad link-based setup.",
    "Updated **NFC Tag Manager** wording to clarify that it manages **Android tag ID links** only.",
    "Updated **NFC Tag Store** product wording so compatibility, reuse and setup instructions now accurately reflect the two-device approach.",
    "Updated **NFC Link Hive** wording so it is clearly positioned as the **Android scanned tag ID** linking page.",
    "Updated **Hive List** so NFC badges now display for both Android (tag ID) and iPhone / iPad (link-enabled) hives.",
    "Updated **Edit Hive** to show NFC status (Android tag or iPhone enabled) in a read-only format."
  ],

  fixed: [
    "Reduced subscriber confusion caused by NFC setup being split across different pages and device types.",
    "Fixed inconsistent NFC guidance where some pages still implied that iPhone and Android used the same blank-tag scanning process.",
    "Improved iPhone / iPad setup reliability by removing the need for users to manually type HiveTag links onto NFC tags.",
    "Fixed issue where iPhone NFC-enabled hives were not visible in the Hive List.",
    "Ensured NFC status persists correctly when editing and saving hives."
  ],

  removed: [],

  security: [],

  breaking: [],

  links: [
    { label: "Set Up NFC Tags", to: "/nfc" },
    { label: "Manage Android NFC Tags", to: "/nfc/manage" },
    { label: "NFC Setup Card", to: "/nfc/instructions" },
    { label: "Buy NFC Tags", to: "/nfc/tags" },
    { label: "Hives", to: "/hives" },
    { label: "Inspections", to: "/inspections" },
    { label: "Release Notes", to: "/updates" }
  ],

  known_issues: [
    "Browser-based Web NFC scanning still depends on device/browser support and works best in Chrome on Android.",
    "iPhone / iPad NFC setup still requires a separate NFC writing app to write the copied HiveTag link onto the physical tag.",
    "Android-tagged hives and iPhone link-written tags are reusable, but they are reassigned in different ways."
  ]
  },
  {
  version: "1.1.2",
  released_at: "2026-02-24T18:00:00Z",
  summary:
    "Weather handling improved across Inspections, Reports, printing and dashboard UX. Inspection weather is now date-accurate, temperature-aware, user-observable conditions are supported, and report exports include fully formatted weather values.",

  added: [
    "Added new **Weather (observed)** field to Inspections, allowing users to manually record real-world conditions at the time of inspection.",
    "Derived inspection weather now includes **average daily temperature (min/max)**, stored canonically in Celsius.",
    "Reports → Print Report now displays formatted **Weather (derived)** and **Weather (observed)** values.",
    "CSV exports (Combined + Inspections) now include a new `weather_observed` column and properly formatted derived weather.",
    "Dashboard stat tiles are now fully clickable and link directly to their respective sections (Apiaries, Hives, Inspections, Tasks, Logbook, NFC Manager)."
  ],

  changed: [
    "Weather in inspections is now **frozen to the inspection date** and no longer reflects current live conditions when editing past records.",
    "Derived weather now displays in the format `12°C – Light drizzle` and automatically respects the user’s temperature preference (°C / °F).",
    "Improved weather date parsing logic to handle mixed timestamp formats safely and prevent incorrect condition display.",
    "Improved report clarity by labelling weather columns explicitly as **derived** vs **observed**.",
    "Dashboard stat tiles redesigned for improved mobile UX with centred layout and enhanced visual feedback."
  ],

  fixed: [
    "Fixed issue where edited inspections did not immediately reflect updated observed weather in list views.",
    "Resolved inconsistent weather behaviour between Dashboard, InspectionList and EditInspection flows.",
    "Fixed missing weather_observed data in Reports and CSV exports.",
    "Corrected edge cases where weather timestamps could display incorrect conditions due to format mismatches.",
    "Prevented raw JSON weather strings from appearing in Print Reports or CSV exports."
  ],

  removed: [],

  security: [],

  breaking: [],

  links: [
    { label: "Inspections", to: "/inspections" },
    { label: "Reports", to: "/reports/print" },
    { label: "Dashboard", to: "/dashboard" },
    { label: "Release Notes", to: "/updates" }
  ],

  known_issues: [
    "Weather data is derived from historical forecast APIs and may not perfectly match hyper-local microclimates.",
    "If no historical forecast data is available for a specific timestamp, the derived weather field may be blank while observed weather remains available.",
    "Temperature display relies on stored canonical Celsius values and converts for display only."
  ]
  },
  {
  version: "1.1.1",
  released_at: "2026-01-26T18:00:00Z",
  summary:
    "Improved the Apiary Map Markers experience: popups now properly overlay the header/pollen cards (no more hidden forms), reduced 'screen jump' behaviour, added pollen hide/show, tightened 'Pick again' behaviour, and restored the foraging-ring disclaimer.",

  added: [
    "Added a **Hide/Show** toggle on the **Pollen (apiary location)** card so users can collapse it when the map needs more space.",
    "Added stronger **popup styling** (subtle tinted border + clearer shadow) so marker forms stand out against the header/pollen cards.",
    "Restored the legend disclaimer for the foraging ring: **“Indicative range only — bees may forage further depending on conditions.”**"
  ],

  changed: [
    "Popup form sizing is now **responsive**: slightly wider on desktop, but constrained on mobile so it never feels cramped or overflows the viewport.",
    "Popup behaviour adjusted to avoid disorientating map movement: popups no longer force the map to auto-pan (users can move the map if needed).",
    "When a popup opens, the UI layering now temporarily prioritises the map/popup so the popup can sit **above** the header and pollen cards."
  ],

  fixed: [
    "Fixed marker popups rendering **under** the header/pollen cards by correcting z-index/layering (popup now overlays the top UI).",
    "Fixed the **Pick again** flow so it behaves as intended: it clears the selected point and waits for the user to tap a new location, rather than instantly relocating unexpectedly.",
    "Fixed popup form layout issues where some labels/fields appeared to protrude or clip outside the popup container.",
    "Fixed occasional blank page / build errors caused by **syntax issues** (e.g., stray characters after export, missing braces)."
  ],

  removed: [],

  security: [],

  breaking: [],

  links: [
    { label: "Apiaries", to: "/apiaries" },
    { label: "Release Notes", to: "/updates" }
  ],

  known_issues: [
    "Satellite imagery depends on an external tile provider; if the provider rate-limits or has an outage, the Satellite layer may load slowly or appear blank.",
    "Pollen data is shown in the **header card only** (it does not place markers/heatmaps on the map yet). A future enhancement could add an optional on-map pollen overlay layer if desired."
  ]
},
  {
  version: "1.1.0",
  released_at: "2026-01-26T12:00:00Z",
  summary:
    "Added a full-screen Apiary Map page with simple map notes (markers) per apiary, including satellite view toggle, topic-specific icons, quick edit/delete, and mobile-friendly layout improvements.",

  added: [
    "New **Apiary Map Markers** page that loads a full-page map for an apiary and lets users add simple map notes (tap-to-drop marker).",
    "Added an **apiary selector dropdown** on the map page so users can switch between apiaries without leaving the map.",
    "Added a small **Markers: X** counter next to the dropdown to show how many notes exist for the selected apiary.",
    "Added **topic-specific marker icons** for common beekeeping map notes: water source, watercourse, forage hotspot, Asian hornet sighting, shelter/windbreak, risk, access/parking, and Other.",
    "Added **Satellite view** toggle alongside normal map view using a Layer control (Map ↔ Satellite)."
  ],

  changed: [
    "Map UI now uses a **full-screen layout** that remains user-friendly on mobile (header can wrap/stack on smaller screens).",
    "Map controls (layers + zoom) positioned to avoid clashing with the top header (controls moved to the bottom-right).",
    "Marker rendering hardened by ensuring coordinates are treated as numeric values when passed to Leaflet."
  ],

  fixed: [
    "Fixed Leaflet controls overlapping the map header by disabling the default zoom control and rendering a bottom-right **ZoomControl**.",
    "Fixed markers appearing to drift / not follow zoom correctly by using a proper pin-style SVG icon with correct anchor settings (no manual CSS translate).",
    "Fixed popup forms being hidden under the header by measuring the header height and adding **dynamic top padding** to the map area."
  ],

  removed: [],

  security: [],

  breaking: [],

  links: [
    { label: "Apiaries", to: "/apiaries" },
    { label: "Release Notes", to: "/updates" }
  ],

  known_issues: [
    "Satellite imagery depends on an external tile provider; if the provider rate-limits or has an outage, the Satellite layer may load slowly or appear blank.",
    "On very small screens, popups may still feel tight; the map header stacks to preserve tap targets and readability."
  ]
},

  {
  version: "1.0.9",
  released_at: "2026-01-25T12:00:00Z",
  summary:
    "Added beginner-friendly siting guides for apiary and hive placement, with quick access buttons on the New Apiary and New Hive pages.",

  added: [
    "New **Apiary Siting Guide** page (step-by-step) to help beginners choose a safe, practical apiary location.",
    "New **Hive Siting Guide** page (step-by-step) covering entrance orientation, flight paths, stand stability, shelter, and working space.",
    "Added **Apiary Siting Guide** button to **New Apiary** for quick access while creating a new apiary.",
    "Added **Hive Siting Guide** button to **New Hive** for quick access while creating a new hive."
  ],

  changed: [
    "Routing updated with two new protected guide routes: **/apiaries/step-by-step** and **/hives/step-by-step**."
  ],

  fixed: [
    "Back navigation on the new siting guide pages now returns correctly when opened from the New Apiary / New Hive flows (opened in the same tab)."
  ],

  removed: [],

  security: [],

  breaking: [],

  links: [
    { label: "Apiaries", to: "/apiaries" },
    { label: "Hives", to: "/hives" },
    { label: "Inspections", to: "/inspections" },
    { label: "Dashboard", to: "/dashboard" },
    { label: "Help", to: "/help" },
    { label: "Release Notes", to: "/updates" }
  ],

  known_issues: [
    "If the siting guides are opened in a new tab, browser history may be empty so the Back button cannot return to the originating form; open the guides in the same tab for expected Back behaviour."
  ]
},

  {
  version: "1.0.8",
  released_at: "2026-01-13T12:00:00Z",
  summary:
    "Bee Health Helper: added UK urgent-reporting alerts (shown even when not in top results), and improved results safety messaging for high-significance pests/diseases.",

  added: [
    "New **Bee Health Helper** foundations for triage (one question at a time) with **Yes / No / Not sure** answers and an **Expand all** option.",
    "Added **Reset all** and a persistent **disclaimer** block at the top of the Bee Health Helper page.",
    "Added an **urgent reporting trigger system** (`urgentReporting`) so the UI can surface **UK reporting guidance** even if a notifiable pest/disease does not appear in the top results."
  ],

  changed: [
    "Bee Health Helper results now include an **urgent reporting banner** when urgent triggers are hit, not just when an alert condition appears in the top results.",
    "Results panel wiring updated to pass `urgentHit` through to the UI and choose the correct UK reporting panel mode (`asian_hornet`, `shb`, or general)."
  ],

  fixed: [
    "Fixed edge cases where high-significance reporting guidance could be missed when the related condition did not rank in the top list due to unknown/partial answers."
  ],

  removed: [],

  security: [
    "Strengthened safe-use messaging by surfacing **official UK reporting guidance** when urgent triggers are selected, reducing the risk of delayed escalation for notifiable pests/diseases."
  ],

  breaking: [],

  links: [
    { label: "Colony Health Check", to: "/bee-health" },
    { label: "Inspections", to: "/inspections" },
    { label: "Dashboard", to: "/dashboard" },
    { label: "Help", to: "/help" },
    { label: "Release Notes", to: "/updates" }
  ],

  known_issues: [
    "The Bee Health Helper is an early version and is **not a diagnostic tool**; it provides pattern-based triage only.",
    "Some results may remain inconclusive if many answers are set to “Not sure”; use **Recommended next checks** to narrow it down."
  ]
},

  {
  version: "1.0.7",
  released_at: "2026-01-04T12:00:00Z",
  summary:
    "Fixed cross-page navigation between Inspections and Logbook so highlighted items reliably jump to the correct page, and return-to-page behaviour is preserved when moving between linked records.",

  added: [
    "Added **return-to-page context** (`return_page`) when navigating from **Inspections → Logbook**, allowing **Logbook → View Inspection** to return to the exact inspection list page you came from.",
    "Added deterministic **page alignment for highlighted inspections** in InspectionList by fetching ordered IDs under the current filters and calculating the correct page for the highlighted record."
  ],

  changed: [
    "Inspections pagination is now **URL-driven** (`?page=`) as the source of truth, improving consistency across refreshes and deep links.",
    "Updated Logbook → “View Inspection” links to include the original `page` when available, ensuring the inspection highlight is visible immediately on return.",
    "Standardised cross-list navigation params (`highlight`, `type`, `page`, `return_page`) to reduce unexpected page jumps and stale list state."
  ],

  fixed: [
    "Fixed cases where **View Inspection** from a highlighted logbook entry would land on the wrong inspection page (record not visible until paging around).",
    "Fixed inconsistent ordering/page results caused by list views not aligning the highlight target with the current filter+sort set.",
    "Fixed navigation loops/edge cases by preventing repeated highlight-page alignment triggers for the same URL state."
  ],

  removed: [],

  security: [],

  breaking: [],

  links: [
    { label: "Inspections", to: "/inspections" },
    { label: "Logbook", to: "/logbook" },
    { label: "Dashboard", to: "/dashboard" },
    { label: "Help", to: "/help" },
    { label: "Release Notes", to: "/updates" }
  ],

  known_issues: [
    "If you click the sidebar **Inspections** link while already on /inspections, React Router may preserve the current query string (including `page=`) depending on navigation behaviour; this is expected unless the link is changed to explicitly reset `?page=1`.",
    "Highlight alignment relies on the same filters/sort used by the list; changing filters after following a deep link may move the highlighted record to a different page."
  ]
},

  {
  version: "1.0.6",
  released_at: "2026-01-01T12:00:00Z",
  summary:
    "List pages unified with a consistent, responsive filter bar (Apiary + Hive + date range), improved Clear Hive behaviour, and server-side date filtering added for Tasks (Todos).",

  added: [
    "Added **Hive filtering** to Logbook list (LogEntryList) with apiary-aware hive dropdown options.",
    "Added **date range filtering (From/To)** to Logbook list, using the logbook `date` field (server-side).",
    "Added **date range filtering (From/To)** to Task list (TodoList), using the `due_date` field (server-side).",
    "Added **Hive filtering** to Task list (TodoList), with apiary-aware hive dropdown options."
  ],

  changed: [
    "Aligned list page controls to a consistent layout: **filters sit under the heading**, run left-to-right on desktop, and **stack cleanly on mobile**.",
    "Updated Inspection list filter bar to match the same responsive style as Logbook (single-row layout on desktop, stacked on mobile).",
    "Improved **Clear Hive** behaviour so it appears **beside the Hive dropdown** (instead of dropping below/under other controls).",
    "Standardised URL-synced filters across lists using shared query params: `apiary_id`, `hive_id`, `from`, `to` (while preserving highlight/type params)."
  ],

  fixed: [
    "Fixed responsive layout issues where date inputs could appear misaligned (label left, input right) on smaller screens.",
    "Fixed cases where **Clear Hive** would appear under the date fields or disappear due to flex wrapping behaviour.",
    "Improved consistency of filter UX across Inspections, Logbook and Tasks (same stacking rules, spacing, and control sizing)."
  ],

  removed: [],

  security: [
    "Filters are now applied defensively using server-side query constraints (`gte/lte`) on DATE fields to reduce edge-case parsing and inconsistent client-side filtering."
  ],

  breaking: [],

  links: [
    { label: "Inspections", to: "/inspections" },
    { label: "Logbook", to: "/logbook" },
    { label: "Tasks", to: "/todos" },
    { label: "Dashboard", to: "/dashboard" },
    { label: "Help", to: "/help" }
  ],

  known_issues: [
    "If a browser window is extremely narrow, the filter bar may wrap onto multiple rows (by design) to preserve input usability.",
    "Date filtering relies on saved dates being present; items with no date/due date may not appear when a From/To range is set."
  ]
},

  {
  version: "1.0.5",
  released_at: "2025-12-06T18:00:00Z",
  summary:
    "Seasonal Beekeeper Notes unified across Weather and Dashboard, new treatment advisories added, disclaimers strengthened, dashboard preview added, and multiple stability improvements to weather behaviour.",

  added: [
    "New **Seasonal Beekeeper Notes** system providing season-aware guidance for winter, spring, summer and autumn, now including **Varroa/treatment advisory cues** in a legally safe, non-prescriptive form.",
    "Dashboard now shows a **Beekeeper Notes preview** (first 3 items) with a **“View full notes”** link taking the user directly to the Weather page.",
    "New strengthened **disclaimer** text across Weather and Dashboard, clarifying that notes are advisory only, not treatment instructions, and depend on local conditions.",
    "Dashboard preview now uses the same seasonal engine as the Weather page to ensure **identical logic** between both views."
  ],

  changed: [
    "The Weather page ‘Beekeeper Notes’ heading is now **Seasonal Beekeeper Notes** for clarity and consistency.",
    "Advisories have been expanded to incorporate **season-specific treatment planning guidance** (e.g., late-summer Varroa timing, winter monitoring), while avoiding product-specific recommendations.",
    "Dashboard now renders a reduced version of the notes without altering layout or tile structure.",
    "Disclaimer wording revised to ensure stronger alignment with best-practice and to avoid ambiguity around inspections, feeding and chemical treatments."
  ],

  fixed: [
    "Resolved mismatches between Dashboard and Weather advisory text where headings, disclaimers or preview formatting previously diverged.",
    "Fixed cases where the Dashboard would temporarily show empty notes even when Weather notes were available.",
    "Improved consistency in wind-speed displays (mph on Dashboard snapshot) to prevent UK/US unit confusion."
  ],

  removed: [],

  security: [
    "Hardened language around treatments to avoid accidental interpretation as prescriptive instructions, reducing liability exposure.",
    "Ensured external weather data is handled safely with defensive parsing on Dashboard as well as Weather."
  ],

  breaking: [],

  links: [
    { label: "Weather", to: "/weather" },
    { label: "Dashboard", to: "/dashboard" },
    { label: "Apiaries", to: "/apiaries" },
    { label: "Help", to: "/help" }
  ],

  known_issues: [
    "Weather loading time can still be slow when the forecast provider responds late; further optimisation planned (timeouts + fewer fallback calls).",
    "Seasonal notes depend on the user's system date; incorrect device date/time may result in mismatched seasonal advice.",
    "Dashboard preview shows only the first 3 notes by design — full context always requires visiting the Weather page."
  ]
},
{
    version: "1.0.4",
    released_at: "2025-12-03T18:00:00Z",
    summary:
      "Weather page rebuilt with apiary-aware forecasts, beekeeper-focused guidance, live pollen levels, official weather warnings, unit toggles, and more resilient error handling.",

    added: [
      "New **Weather** page layout with a clear ‘Now’, **Today (hour by hour)** strip, and **Next 5 days** forecast cards.",
      "Weather is now **apiary-aware**: forecasts are pulled per-apiary using stored latitude/longitude, with a safe London fallback if coordinates are missing or invalid.",
      "New **Beekeeper Notes** sidebar that turns raw weather into practical guidance (strong wind alerts, heavy rain, cold nights, hot spells, and inspection-friendly days).",
      "Temperature **unit toggle** (°C/°F) and wind **speed toggle** (km/h ↔ mph) added, wired through all current + forecast panels and beekeeper notes.",
      "New **Official Weather Warnings** panel that surfaces severe-weather alerts for the selected apiary when the forecast provider supplies them.",
      "New **Pollen** cards showing current and peak **tree**, **grass** and **weed** pollen levels for the next few hours, based on the selected apiary location.",
      "“Weather temporarily unavailable (provider error)” now includes a quiet **circuit breaker**: we back off for a short time after provider failures to keep the UI responsive."
    ],

    changed: [
      "Weather page UX fully refreshed to use darker cards, clearer icons, and responsive horizontal scrolling for the hourly forecast on mobile.",
      "Current conditions now include **feels-like temperature**, humidity, wind speed and direction, with local time zone handled by the forecast provider.",
      "Behind the scenes, the app now tries multiple Open-Meteo forecast shapes (modern `current`, legacy `current_weather=true`, and a derived-from-hourly fallback) before giving up.",
      "Weather errors are now less noisy and more consistent, and successful calls clear any previous circuit-breaker lockout automatically."
    ],

    fixed: [
      "Fixed cases where apiaries with missing or out-of-range coordinates caused confusing or broken weather displays.",
      "Resolved layout issues where the **Weather & temperature notes** and **Hive & feeding considerations** style logic in Beekeeper Notes could misalign under certain thresholds.",
      "Addressed occasional UI flicker when switching between apiaries on slower connections."
    ],

    removed: [],

    security: [
      "Hardened weather fetching by enforcing JSON-only responses and defensive parsing to avoid crashes on unexpected provider output."
    ],

    breaking: [],

    links: [
      { label: "Weather", to: "/weather" },
      { label: "Apiaries", to: "/apiaries" },
      { label: "Dashboard", to: "/dashboard" },
      { label: "Help", to: "/help" }
    ],

    known_issues: [
      "Official weather warnings and pollen feeds depend on external providers; in some regions they may show “No data” even when other services report something.",
      "If a provider outage occurs, the circuit breaker will temporarily suppress repeated calls; try again a little later or switch apiary once things recover.",
      "Accurate local forecasts still depend on you saving correct coordinates for each apiary."
    ]
  },

  {
    version: "1.0.3",
    released_at: "2025-11-29T09:00:00Z",
    summary:
      "Complete NFC system (scan, manage, store), new Stripe checkout for NFC tags, UK-only NFC shipping, Premium gating UX, privacy updates, and NFC-related UI polish across the platform.",

    added: [
      // NFC System
      "New **Scan NFC Tag** page with Premium-only gating, permission handling, Web NFC support detection and friendly fallbacks.",
      "New **NFC Tag Manager** to view, filter, and clear linked NFC UIDs for hives.",
      "New **NFC Setup Card** (printable A4-style instructions) linked from the NFC Scan page.",
      "New **Buy NFC Tags** store page with quantity selector, estimated totals, technical specs, and product image.",
      "New **NFC tag UID linking**: unknown tags automatically open **New Hive** with `nfc_uid` pre-filled and locked.",
      "New **tap-to-log inspections**: known tags jump straight into **New Inspection** with hive + apiary pre-filled.",
      "Added **NFC UIDs** to Hive records and database lookup for fast tag→hive resolution.",
      "Reports → **Print Report** now includes a dedicated **NFC Tags** section and CSV export, respecting apiary/hive + archived filters."
    ],

    // Stripe + Checkout
    changed: [
      // NFC UX
      "Improved Web NFC error handling with clearer messages for NotAllowed, Abort, NotSupported and empty UIDs.",
      "NFCScan redesigned with clearer Premium messaging, improved device-browser warnings, and polished layout.",
      "Updated New Inspection and New Hive flows to correctly handle NFC-origin navigation (`source=nfc`) so scans route cleanly into the right hive.",

      // Privacy Policy
      "Privacy Policy updated with a new **NFC Tags** section explaining UID storage, lookup behaviour, and non-tracking use.",
      "Clarified third-party references (Stripe billing, LocationIQ, OpenStreetMap).",

      // Routing & Checkout
      "Added new protected route **/nfc/tags** for the NFC store checkout screen.",
      "Grouped NFC routes together for clarity: `/nfc`, `/nfc/manage`, `/nfc/instructions`, `/nfc/tags`.",
      "NFC checkout now uses a Stripe Shipping Rate for **UK-only flat shipping (£1.55)** and reads Stripe keys from environment for easy test/live switching."
    ],

    fixed: [
      "Fixed redirect issues when purchasing NFC tags while logged out (now routes you through login and back to the NFC store).",
      "Fixed cases where NFCScan could run with stale subscription state.",
      "Resolved misreported NFC support on certain Android browsers by tightening feature detection.",
      "Fixed UI flicker when checking subscription level on NFCScan.",
      "Fixed missing image reference by adding `nfctag.webp` to `/public` for the NFC product preview.",
      "Corrected layout spacing on mobile for NFC pages."
    ],

    removed: [],

    security: [
      "Enhanced CORS and header handling in `create-nfc-checkout` based on Supabase Edge best practices.",
      "Edge Function now validates quantity and ensures a logged-in user before creating a Checkout Session."
    ],

    breaking: [],

    links: [
      { label: "Scan NFC Tag", to: "/nfc" },
      { label: "Manage NFC Tags", to: "/nfc/manage" },
      { label: "Buy NFC Tags", to: "/nfc/tags" },
      { label: "Premium Pricing", to: "/pricing" },
      { label: "Hives", to: "/hives" },
      { label: "Inspections", to: "/inspections" },
      { label: "Privacy Policy", to: "/legal/privacy" }
    ],

    known_issues: [
      "Web NFC support varies across devices: iOS Safari still does not support Web NFC scanning.",
      "If a tag UID is locked by the manufacturer, it cannot be rewritten (but still works for read-only flows).",
      "Shipping for NFC tag orders is currently UK-only, and Stripe’s address auto-fill may not pre-fill on some browsers."
    ]
  },

  {
    version: "1.0.2",
    released_at: "2025-11-01T11:30:00Z",
    summary:
      "Sales & Expenses list pages with edit flows, unified Edit buttons, Sidebar re-organised (lists first + Quick Create), and Default Currency behaviour documented.",
    added: [
      // Lists & edit pages
      "New **Expenses (List)** with category, vendor, invoice #, amount, and an **Edit** button on each row.",
      "New **Edit Expense** page and routes.",
      "New **Sales (List)** with invoice/customer/channel, item count, totals, and an **Edit** button on each row.",
      "New **Edit Sale** page and routes.",
      // Help / Currency docs
      "Help updated with a new **Default Currency (How It Works)** subsection covering where your default currency is used (Sales totals display, **New Expense** prefill, Inventory list display).",
      // Sidebar IA
      "Sidebar: under **Inventory & Finance**, added a **Quick Create** dropdown containing **New Inventory**, **New Sale**, **New Expense**."
    ],
    changed: [
      // Navigation / IA
      "Sidebar: **Inventory & Finance** now lists **Inventory**, **Sales**, **Expenses**, **Profit & Loss**, **Reports** first, followed by a **Quick Create** dropdown.",
      // Flows
      "After saving **New Expense**, you now return to **Expenses (List)**.",
      "After saving **New Sale**, you now return to **Sales (List)**.",
      // Dates & display
      "Profit & Loss report dates show in **DD/MM/YYYY**.",
      // Buttons
      "Unified **Edit** button styling in **Sales (List)** and **Expenses (List)** to match Inventory (compact bordered button instead of blue text link).",
      // Currency behaviour
      "**Default currency** now clearly drives: Sales totals display; **New Expense** currency pre-fills from your default (still editable); Inventory list uses the item’s currency when set, otherwise your default."
    ],
    fixed: [
      "Resolved **New Item** save errors (now correctly uses `purchase_price`).",
      "Route imports/paths tidied for new pages to avoid Vite import-analysis hiccups.",
      "Minor stability tweaks to Inventory and post-save navigation."
    ],
    removed: [],
    security: [],
    breaking: [],
    links: [
      { label: "Inventory", to: "/inventory" },
      { label: "Sales (List)", to: "/sales" },
      { label: "Expenses (List)", to: "/finance/expenses" },
      { label: "Profit & Loss", to: "/reports/pnl" },
      { label: "Reports", to: "/reports/print" },
      { label: "Quick Create → New Inventory", to: "/inventory/new" },
      { label: "Quick Create → New Sale", to: "/sales/new" },
      { label: "Quick Create → New Expense", to: "/finance/expenses/new" },
      { label: "Help", to: "/help" },
      { label: "Release Notes", to: "/updates" }
    ],
    known_issues: [
      "If a list doesn’t reflect an edit instantly, refresh the page (client cache may delay until next load).",
      "Sales/Expenses lists currently show all of your rows; filters may be added in a future update."
    ]
  },

  {
    version: "1.0.1",
    released_at: "2025-10-31T10:00:00Z",
    summary:
      "Calendar → List deep-link + highlight, unified list filters/pagination, reliable task completion, clearer Logbook ‘Related Inspection’ choices, Dashboard polish, and fixes.",
    added: [
      "Calendar: “View in list” jumps to the list page and auto-highlights the exact item.",
      "Lists support highlight via URL (?highlight=ID&type=...).",
      "Logbook: image lightbox, list/grid toggle, and pagination.",
      "Apiary/Hive/Inspection lists: URL-synced filters + pagination.",
      "Apiaries/Hives: human-readable location labels when coordinates exist.",
      "Hives: inspection counts and safe map rendering when coords are missing.",
      "Tasks: inline “Mark complete” on the list with instant UI update.",
      "Logbook: clearer “Related Inspection” options as “Hive (Apiary) • time”, grouped by date and auto-narrowed by Hive filter.",
      "Inspections: ‘Logbook’ badge + deep-link to Logbook filtered to that inspection with highlight.",
      "Dashboard: recent items open list+highlight; tiny ✎ Edit per entry; “See all … →” links open full lists; tasks show Overdue; weather names default apiary."
    ],
    changed: [
      "Calendar modal: clearer names and actions (Edit • View in list • Close).",
      "Removed duplicate “Mark complete” in Calendar modal to keep flows consistent.",
      "Lightboxes: keyboard controls (Esc/←/→).",
      "Filters persist in URLs on lists.",
      "Dashboard recent links prefer context-first review (list + highlight)."
    ],
    fixed: [
      "Fixed `todos.completed_at` errors when completing tasks or opening from Calendar.",
      "Task completion reliably updates record and UI.",
      "Replaced old Calendar “View” action that could 404 with the new “View in list”.",
      "Pagination edge cases when filters reduce results.",
      "Map/location edge cases with missing/invalid coords.",
      "Logbook: removed ambiguity for same-day inspections by adding Hive (Apiary) + time."
    ],
    removed: [],
    security: [],
    breaking: [],
    links: [
      { label: "Open Calendar", to: "/calendar" },
      { label: "Task List", to: "/todos" },
      { label: "Inspections", to: "/inspections" },
      { label: "Apiaries", to: "/apiaries" },
      { label: "Hives", to: "/hives" },
      { label: "Logbook", to: "/logbook" },
      { label: "View Help", to: "/help" }
    ],
    known_issues: [
      "Reverse-geocoded location labels may appear shortly after first load.",
      "List highlight from Calendar fades after a brief time.",
      "Lightbox images depend on public URLs; deleted/moved files won’t display."
    ]
  }
];

export default function Updates() {
  useEffect(() => {
    document.title = "Release Notes • BeezKnees";
  }, []);

  // Always show most recent first
  const notes = [...NOTES].sort(
    (a, b) => dayjs(b.released_at).valueOf() - dayjs(a.released_at).valueOf()
  );

  return (
    <div id="top" className="p-6 max-w-5xl mx-auto">
      {/* Back link (blue) */}
      <Link
        to="/dashboard"
        className="inline-flex items-center text-blue-600 hover:text-blue-700 mb-4"
      >
        <span className="mr-2" aria-hidden="true">
          ←
        </span>
        Back to Dashboard
      </Link>

      <h2 className="text-2xl font-bold mb-2">Release Notes</h2>
      <p className="text-sm text-gray-600 mb-6">
        See what’s new, what changed, and what was fixed across releases.
      </p>

      {notes.length === 0 ? (
        <p className="text-gray-500">No releases yet.</p>
      ) : (
        <div className="space-y-4">
          {notes.map((n, index) => (
            <details
              key={n.version}
              id={`v-${n.version}`}
              open={index === 0}
              className="overflow-hidden rounded-lg border bg-white"
            >
              <summary className="cursor-pointer px-4 py-3 hover:bg-gray-50">
                <span className="ml-2 inline-flex flex-wrap items-center gap-3 align-middle">
                  <span className="inline-flex items-center rounded bg-yellow-100 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-yellow-800">
                    v{n.version}
                  </span>

                  <time className="text-sm text-gray-600">
                    {dayjs(n.released_at).format("DD/MM/YYYY")}
                  </time>

                  {n.summary && (
                    <span className="text-sm text-gray-800">{n.summary}</span>
                  )}
                </span>
              </summary>

              <div className="grid gap-6 border-t p-4 md:grid-cols-2">
                <NoteSection title="Added" items={n.added} />
                <NoteSection title="Changed" items={n.changed} />
                <NoteSection title="Fixed" items={n.fixed} />

                {(n.removed?.length > 0 || n.security?.length > 0) && (
                  <>
                    <NoteSection
                      title="Removed/Deprecated"
                      items={n.removed}
                    />
                    <NoteSection title="Security" items={n.security} />
                  </>
                )}

                <NoteSection
                  title="Breaking changes"
                  items={n.breaking}
                  highlight
                />
                <NoteSection
                  title="Known issues"
                  items={n.known_issues}
                  muted
                />
              </div>
            </details>
          ))}
        </div>
      )}

    </div>
);
}

function NoteSection({ title, items, highlight = false, muted = false }) {
  if (!items || items.length === 0) return null;
  return (
    <section>
      <h3
        className={
          "text-sm font-semibold mb-1 " +
          (highlight
            ? "text-red-700"
            : muted
            ? "text-gray-500"
            : "text-gray-700")
        }
      >
        {title}
      </h3>
      <ul className="list-disc pl-5 space-y-1 text-sm text-gray-800">
        {items.map((t, idx) => (
          <li key={idx}>{t}</li>
        ))}
      </ul>
    </section>
  );
}
