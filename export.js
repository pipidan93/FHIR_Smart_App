/* =====================================================
   Supplement Memory
   Patient-controlled visit summary export
   ===================================================== */

(() => {

  "use strict";

  // ---------------------------------------------------
  // 01 Export options
  // ---------------------------------------------------

  const exportOptions = [

    {
      id: "patient",
      label: "Patient information",
      selected: true
    },

    {
      id: "contact",
      label: "Phone and address",
      selected: false
    },

    {
      id: "safety",
      label: "Supplement safety review",
      selected: true
    },

    {
      id: "interactions",
      label: "Potential interactions",
      selected: true
    },

    {
      id: "effects",
      label: "Potential adverse effects",
      selected: false
    },

    {
      id: "supplements",
      label: "Current supplements",
      selected: true
    },

    {
      id: "medications",
      label: "Prescription medications",
      selected: true
    },

    {
      id: "history",
      label: "Supplement intake history",
      selected: false
    },

    {
      id: "allergies",
      label: "Allergy records",
      selected: false
    },

    {
      id: "conditions",
      label: "Conditions",
      selected: false
    },

    {
      id: "observations",
      label: "Observations",
      selected: false
    },

    {
      id: "immunizations",
      label: "Immunizations",
      selected: false
    }

  ];


  // ---------------------------------------------------
  // 02 Export presets
  // ---------------------------------------------------

  const presets = {

    supplement: [

      "safety",
      "interactions",
      "supplements",
      "medications"

    ],

    doctor: [

      "patient",
      "safety",
      "interactions",
      "supplements",
      "medications",
      "allergies",
      "conditions"

    ],

    default: exportOptions
      .filter(option => option.selected)
      .map(option => option.id)

  };


  // ---------------------------------------------------
  // 03 Basic DOM helpers
  // ---------------------------------------------------

  function createNode(tag, text = "", className = "") {

    const node = document.createElement(tag);

    if (text !== null && text !== undefined) {
      node.textContent = String(text);
    }

    if (className) {
      node.className = className;
    }

    return node;

  }


  function createButton(text, handler, className = "") {

    const button = createNode(
      "button",
      text,
      className
    );

    button.type = "button";

    button.addEventListener("click", handler);

    return button;

  }


  function getText(id) {

    return document
      .getElementById(id)
      ?.textContent
      ?.trim() || "";

  }


  function appendLine(parent, text, className = "") {

    if (text === null || text === undefined) {
      return;
    }

    const value = String(text).trim();

    if (!value) {
      return;
    }

    parent.append(
      createNode("p", value, className)
    );

  }


  function createSection(title) {

    const section = createNode(
      "section",
      "",
      "export-report-section"
    );

    section.append(
      createNode("h3", title)
    );

    return section;

  }


  function formatNumber(value) {

    return Number.isFinite(value)

      ? value.toLocaleString("en-US", {
          maximumFractionDigits: 4
        })

      : "Unavailable";

  }


  function generatedDate() {

    return new Date().toLocaleString("en-US", {

      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short"

    });

  }


  // ---------------------------------------------------
  // 04 Patient information
  // ---------------------------------------------------

  function patientSection() {

    const section = createSection(
      "Patient information"
    );

    const age = getPatientAge();

    appendLine(section, getText("name"));

    appendLine(section, getText("dob"));

    appendLine(
      section,
      "Age: " + (age ?? "Not recorded")
    );

    appendLine(
      section,
      getText("gender").replace(/^\s*·\s*/, "")
    );

    return section;

  }


  function contactSection() {

    const section = createSection(
      "Contact information"
    );

    const phone = getText("phone");

    const address = getText("address");

    appendLine(section, phone);

    appendLine(section, address);

    if (!phone && !address) {

      appendLine(
        section,
        "Contact information unavailable."
      );

    }

    return section;

  }


  // ---------------------------------------------------
  // 05 Supplement safety table
  // ---------------------------------------------------

  function safetySection(daily) {

    const section = createSection(
      "Supplement safety review"
    );

    if (!daily.totals.length) {

      appendLine(
        section,
        "No supplements entered."
      );

      return section;

    }

    const table = createNode(
      "table",
      "",
      "export-table"
    );

    const thead = document.createElement("thead");

    const header = document.createElement("tr");

    [
      "Ingredient",
      "Daily intake",
      "Daily UL",
      "% of UL"
    ].forEach(title => {

      const th = createNode("th", title);

      th.scope = "col";

      header.append(th);

    });

    thead.append(header);

    table.append(thead);

    const tbody = document.createElement("tbody");

    for (const item of daily.totals) {

      const standard = getApplicableStandard(item);

      const percentage = calculateULPercentage(item);

      const row = document.createElement("tr");

      const validLimit =
        standard &&
        Number.isFinite(standard.upperLimit);

      const limitUnit =
        standard?.unit || item.unit || "";

      const amountUnit = item.unit || "";

      const compatibleUnits =
        amountUnit &&
        limitUnit &&
        amountUnit.trim().toLowerCase() ===
        limitUnit.trim().toLowerCase();

      const canCompare =
        validLimit &&
        compatibleUnits &&
        Number.isFinite(item.amount) &&
        Number.isFinite(percentage);

      let percentageText = canCompare

        ? formatNumber(percentage) + "%"

        : "Unavailable";

      if (canCompare) {

        if (item.amount > standard.upperLimit) {

          row.classList.add("export-over-limit");

          percentageText += " · Above UL";

        } else if (
          item.amount === standard.upperLimit
        ) {

          row.classList.add("export-at-limit");

          percentageText += " · At UL";

        }

      }

      row.append(

        createNode(
          "td",
          item.ingredient
        ),

        createNode(
          "td",
          formatNumber(item.amount) +
          " " + amountUnit
        ),

        createNode(
          "td",
          validLimit

            ? formatNumber(standard.upperLimit) +
              " " + limitUnit

            : "Unavailable"
        ),

        createNode(
          "td",
          percentageText
        )

      );

      tbody.append(row);

    }

    table.append(tbody);

    section.append(table);

    appendLine(

      section,

      "UL = Tolerable Upper Intake Level. " +
      "Calculated intake includes listed supplements only. " +
      "Food, beverages and medications are excluded. " +
      "A value below the UL does not establish safety.",

      "export-note"

    );

    return section;

  }


  // ---------------------------------------------------
  // 06 Potential interactions
  // ---------------------------------------------------

  function interactionSection(daily) {

    const section = createSection(
      "Potential drug–supplement interactions"
    );

    const medications = getMedicationNames();

    const medicationData = record.sections?.[0];

    const matches = checkInteractions(

      daily.totals,
      medications

    );

    if (!daily.totals.length) {

      appendLine(
        section,
        "No supplements entered for screening."
      );

    } else if (
      medicationData?.available === false
    ) {

      appendLine(
        section,
        "Prescription data unavailable. " +
        "Interaction screening could not be completed."
      );

    } else if (!medications.length) {

      appendLine(
        section,
        "No identifiable active prescription orders available."
      );

    } else if (!matches.length) {

      appendLine(
        section,
        "No matches were identified among the selected " +
        "interaction rules and available prescription orders."
      );

    } else {

      for (const match of matches) {

        const card = createNode(
          "div",
          "",
          "export-interaction"
        );

        card.append(

          createNode(
            "strong",

            match.ingredient +
            " + " +
            match.medication
          )

        );

        if (match.drugClass) {

          appendLine(
            card,
            "Drug class: " + match.drugClass
          );

        }

        if (match.risk) {

          appendLine(
            card,
            "Potential risk: " + match.risk
          );

        }

        if (match.action) {

          appendLine(
            card,
            "Suggested action: " + match.action
          );

        }

        if (
          match.url &&
          /^https:\/\//i.test(match.url)
        ) {

          appendLine(
            card,
            "Reference: " + match.url,
            "export-reference"
          );

        }

        section.append(card);

      }

    }

    if (medicationData?.partial) {

      appendLine(
        section,
        "Prescription records may be incomplete.",
        "export-note"
      );

    }

    appendLine(

      section,

      "Prescription orders do not confirm current use. " +
      "Screening covers selected interactions only. " +
      "Confirm your medication list with a pharmacist " +
      "or healthcare professional.",

      "export-note"

    );

    return section;

  }


  // ---------------------------------------------------
  // 07 Potential adverse effects
  // ---------------------------------------------------
// ---------------------------------------------------
// 07 Potential adverse effects
// ---------------------------------------------------

function adverseEffectsSection() {
  const section = createSection(
    "Potential adverse effects"
  );
  const boxes = Array.from(
    document.querySelectorAll(".safety-box")
  ).filter(box =>
    !box.closest("#exportDialog") &&
    !box.closest("#sheet")
  );
  const displayed = new Set();
  let unmatched = 0;
  for (const box of boxes) {
    const details = box.querySelector(
      ".effect-details"
    );
    if (!details) {
      continue;
    }
    // Extract ingredient name
    const progress = box.querySelector(
      "progress[aria-label]"
    );
    const label = progress?.getAttribute(
      "aria-label"
    ) || "";
    const match = label.match(
      /^(.+?)\s+daily upper limit percentage$/i
    );
    const ingredient = match?.[1]?.trim();
    if (!ingredient) {
      unmatched++;
      continue;
    }
    if (displayed.has(ingredient)) {
      continue;
    }
    // Extract individual adverse effects
    const effects = Array.from(
      details.querySelectorAll("li")
    ).map(item =>
      item.textContent.trim()
    ).filter(Boolean);
    if (!effects.length) {
      continue;
    }
    displayed.add(ingredient);
    // Create ingredient-specific card
    const card = createNode(
      "div",
      "",
      "export-effect"
    );
    card.dataset.ingredient = ingredient;
    card.append(
      createNode(
        "strong",
        ingredient,
        "export-effect-title"
      )
    );
    const list = createNode(
      "ul",
      "",
      "export-effect-list"
    );
    for (const effect of effects) {
      list.append(
        createNode("li", effect)
      );
    }
    card.append(list);
    // Include the original NIH reference
    const reference = box.querySelector(
      ".reference-link"
    );
    if (reference?.href) {
      try {
        const url = new URL(reference.href);
        if (
          url.protocol === "https:" &&
          url.hostname === "ods.od.nih.gov"
        ) {
          const link = createNode(
            "a",
            "NIH ODS reference: " + url.href,
            "export-reference"
          );
          link.href = url.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          card.append(link);
        }
      } catch {
        console.warn(
          "Invalid nutrient reference URL."
        );
      }
    }
    section.append(card);
  }
  if (!displayed.size) {
    appendLine(
      section,
      "No ingredient-specific adverse-effect " +
      "information could be displayed."
    );
  }
  if (unmatched > 0) {
    appendLine(
      section,
      "Some adverse-effect information could not " +
      "be linked to a specific ingredient.",
      "export-note"
    );
  }
  appendLine(
    section,
    "These are potential adverse effects associated " +
    "with the listed ingredients. They are not " +
    "documented symptoms experienced by the patient.",
    "export-note"
  );
  return section;
}
 

  // ---------------------------------------------------
  // 08 Patient-reported supplements
  // ---------------------------------------------------

  function supplementSection(daily) {

    const section = createSection(
      "Patient-reported supplements"
    );

    if (!products.size) {

      appendLine(
        section,
        "No supplements entered."
      );

      return section;

    }

    let productCount = 0;

    try {

      const bundle = ipsBundle(record);

      const sections =
        bundle.entry[0].resource.section || [];

      const medicationSection = sections.find(item =>

        /medications.*supplements/i.test(
          item.title || ""
        )

      );

      if (medicationSection?.text?.div) {

        const xml = new DOMParser().parseFromString(

          medicationSection.text.div,

          "application/xml"

        );

        const paragraphs = Array.from(
          xml.querySelectorAll("p")
        );

        let insideSupplements = false;

        for (const paragraph of paragraphs) {

          const text = paragraph.textContent.trim();

          if (
            /^patient-reported supplements/i.test(text)
          ) {

            insideSupplements = true;

            continue;

          }

          if (
            /^prescription orders/i.test(text) ||
            /^totals cover/i.test(text)
          ) {

            break;

          }

          if (
            insideSupplements &&
            text &&
            !/\bfrom\b/i.test(text) &&
            /\bdaily\b/i.test(text)
          ) {

            appendLine(section, text);

            productCount++;

          }

        }

      }

    } catch (error) {

      console.warn(
        "Supplement display unavailable.",
        error
      );

    }

    if (productCount !== products.size) {

      appendLine(

        section,

        "Some product details could not be extracted. " +
        "Review the original supplement list before sharing.",

        "export-note"

      );

    }

    if (daily.totals.length) {

      section.append(
        createNode("h4", "Daily ingredient totals")
      );

      for (const item of daily.totals) {

        appendLine(

          section,

          item.ingredient +
          " · " +
          formatNumber(item.amount) +
          " " +
          (item.unit || "") +
          "/day"

        );

      }

    }

    appendLine(

      section,

      "These products and quantities are patient-reported " +
      "and have not been independently verified.",

      "export-note"

    );

    return section;

  }


  // ---------------------------------------------------
  // 09 Clinical records
  // ---------------------------------------------------
  // ---------------------------------------------------
// Format FHIR dates for patient-friendly display
// ---------------------------------------------------
function formatClinicalDate(text) {
  if (!text) {
    return "";
  }
  return String(text).replace(
    /\b(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?(?![\dT])/g,
    (original, year, month, day) => {
      const date = new Date(
        Date.UTC(
          Number(year),
          Number(month) - 1,
          Number(day)
        )
      );
      if (
        date.getUTCFullYear() !== Number(year) ||
        date.getUTCMonth() !== Number(month) - 1 ||
        date.getUTCDate() !== Number(day)
      ) {
        return original;
      }
      return date.toLocaleDateString(
        "en-US",
        {
          year: "numeric",
          month: "short",
          day: "numeric",
          timeZone: "UTC"
        }
      );
    }
  );
}
  function clinicalSection(title, index) {
    const section = createSection(title);
    const data = record.sections?.[index];
    if (!data || data.available === false) {
      appendLine(
        section,
        data?.note || "Clinical information unavailable."
      );
      return section;
    }
    if (data.partial) {
      appendLine(
        section,
        "Partial view. Additional records may be omitted.",
        "export-note"
      );
    }
    const lines = Array.isArray(data.lines)
      ? data.lines
      : [];
    if (!lines.length) {
      appendLine(
        section,
        data.note ||
        "No records returned for this search."

      );
      return section;
    }
    const list = createNode(
      "ul",
      "",
      "export-clinical-list"
    );
    for (const line of lines) {
      const text = typeof line === "string"
        ? line
        : line?.text || line?.label || "";
    if (text) {
        const displayText = index === 0
            ? formatClinicalDate(text)
            : text;
        list.append(
            createNode(
             "li",
             displayText
         )
        );
    }
    }

    if (list.children.length) {

      section.append(list);

    } else {

      appendLine(
        section,
        "Records were returned but could not be displayed."
      );

    }

    if (index === 0) {

      appendLine(

        section,

        "Prescription orders do not establish " +
        "current medication use.",

        "export-note"

      );

    }

    if (index === 3) {

      appendLine(

        section,

        "Some observations may lack descriptive names " +
        "or measurement units. Confirm the original results " +
        "before interpretation.",

        "export-note"

      );

    }

    return section;

  }


  // ---------------------------------------------------
  // 10 Intake history
  // ---------------------------------------------------

  function historySection() {

    const section = createSection(
      "Supplement intake summary"
    );

    const period = selectedPeriod();

    const caption = String(
      period.caption || ""
    ).replace(/\b1 days\b/g, "1 day");

    appendLine(
      section,
      caption,
      "export-period"
    );

    const basis = document.getElementById("basis");

    const isLogged = basis?.value === "logged";

    appendLine(

      section,

      isLogged

        ? "Based on logged supplement entries."

        : "Projected totals based on the current daily plan. " +
          "These are not confirmed historical intake records.",

      "export-note"

    );

    if (!period.totals?.length) {

      appendLine(
        section,
        "No entries in this period."
      );

      return section;

    }

    for (const item of period.totals) {

      appendLine(

        section,

        [item.label, item.sources]
          .filter(Boolean)
          .join(" · ")

      );

    }

    return section;

  }


// ---------------------------------------------------
// 11 Data sources and limitations
// ---------------------------------------------------

function limitationSection() {

  const section = createSection(
    "Data sources and limitations"
  );

  section.classList.add(
    "export-limitations"
  );

  const sources = [

    record.live

      ? "Clinical information was retrieved through SMART on FHIR."

      : "Clinical information is based on a fictional demonstration record.",

    "Supplement products and quantities are patient-reported and have not been independently verified.",

    "Nutrient reference values are configured in Supplement Memory. Available NIH Office of Dietary Supplements (ODS) references are provided where applicable.",

    "This patient-selected summary may not represent the complete medical record.",

    "Missing records do not establish the absence of a condition, allergy or medication.",

    "Prescription orders do not confirm current medication use.",

    "Interaction screening covers selected rules only and may not identify all potential interactions.",

    "This report supports communication with healthcare professionals. It does not provide a diagnosis or recommend changes to treatment."

  ];

  const list = createNode(
    "ul",
    "",
    "export-limitations-list"
  );

  for (const source of sources) {

    list.append(
      createNode("li", source)
    );

  }

  section.append(list);

  return section;

}




  // ---------------------------------------------------
  // 12 Initialize export interface
  // ---------------------------------------------------

  function initializeExport() {

    const sheet = document.getElementById("sheet");

    const report = document.getElementById("report");

    const closeSheet =
      document.getElementById("closeSheet");

    if (!sheet || !report || !closeSheet) {

      console.warn(
        "Visit summary elements were not found."
      );

      return;

    }

    if (document.getElementById("openExport")) {
      return;
    }


    // Add export button to existing Visit Summary

    const openButton = createButton(

      "Customize & export",

      openExport,

      "export-primary"

    );

    openButton.id = "openExport";

    closeSheet.insertAdjacentElement(
      "afterend",
      openButton
    );


    // Create separate export dialog

    const dialog = createNode(
      "dialog",
      "",
      "export-dialog"
    );

    dialog.id = "exportDialog";

    dialog.setAttribute(
      "aria-labelledby",
      "exportTitle"
    );

    document.body.append(dialog);


    // Toolbar

    const toolbar = createNode(
      "div",
      "",
      "export-toolbar"
    );

    const title = createNode(
      "h2",
      "Customize your visit summary"
    );

    title.id = "exportTitle";

    const closeButton = createButton(

      "Back to summary",

      () => dialog.close(),

      "export-secondary"

    );

    toolbar.append(
      title,
      closeButton
    );

    dialog.append(toolbar);


    // Introduction

    const introduction = createNode(

      "p",

      "Choose the information you would like to include. " +
      "Your export preview updates automatically.",

      "export-introduction"

    );

    dialog.append(introduction);


    // Presets

    const presetBar = createNode(
      "div",
      "",
      "export-presets"
    );

    const presetSelect = document.createElement(
      "select"
    );

    presetSelect.id = "exportPreset";

    const presetLabel = createNode(
      "label",
      "Export mode"
    );

    presetLabel.htmlFor = "exportPreset";

    const modeOptions = [

      ["default", "Default selection"],

      ["supplement", "Supplement review"],

      ["doctor", "Doctor visit"],

      ["custom", "Custom selection"]

    ];

    for (const [value, label] of modeOptions) {

      const option = createNode(
        "option",
        label
      );

      option.value = value;

      presetSelect.append(option);

    }

    presetBar.append(
      presetLabel,
      presetSelect
    );

    dialog.append(presetBar);


    // Checkbox panel

    const optionsPanel = createNode(
      "fieldset",
      "",
      "export-options"
    );

    optionsPanel.append(
      createNode("legend", "Include in your report")
    );

    const grid = createNode(
      "div",
      "",
      "export-grid"
    );

    const checkboxes = new Map();

    for (const option of exportOptions) {

      const label = createNode(
        "label",
        "",
        "export-option"
      );

      const input = document.createElement(
        "input"
      );

      input.type = "checkbox";

      input.id = "export-" + option.id;

      input.checked = option.selected;

      checkboxes.set(
        option.id,
        input
      );

      label.append(

        input,

        createNode(
          "span",
          option.label
        )

      );

      input.addEventListener("change", () => {

        presetSelect.value = "custom";

        renderExport();

      });

      grid.append(label);

    }

    optionsPanel.append(grid);

    appendLine(

      optionsPanel,

      "Data sources and limitations are always included.",

      "export-note"

    );

    dialog.append(optionsPanel);


    // Privacy notice

    const privacy = createNode(

      "p",

      "Review the preview before printing. " +
      "Interaction results may identify medications " +
      "even when the full prescription list is excluded. " +
      "Intake history may identify supplement products.",

      "export-privacy"

    );

    dialog.append(privacy);


    // Selection buttons

    const actions = createNode(
      "div",
      "",
      "export-actions"
    );

    actions.append(

      createButton(

        "Select all",

        () => {

          applySelection(

            exportOptions.map(option => option.id),

            "custom"

          );

        },

        "export-secondary"

      ),

      createButton(

        "Clear selection",

        () => {

          applySelection([], "custom");

        },

        "export-secondary"

      ),

      createButton(

        "Restore defaults",

        () => {

          applySelection(
            presets.default,
            "default"
          );

        },

        "export-secondary"

      )

    );

    dialog.append(actions);


    // Print controls

    const printBar = createNode(
      "div",
      "",
      "export-print-bar"
    );

    const counter = createNode(
      "span",
      "",
      "export-counter"
    );

    counter.setAttribute(
      "aria-live",
      "polite"
    );

    const printButton = createButton(

      "Print / Save as PDF",

      printSelected,

      "export-primary"

    );

   
        printButton.id = "printSelected";


    // FHIR Bundle preview button

    const fhirPreviewButton = createButton(

      "Preview FHIR Bundle",

      openFHIRPreview,

      "export-secondary"

    );

    fhirPreviewButton.id = "previewFHIR";

    fhirPreviewButton.disabled = true;


    // Export action buttons

    const exportButtonGroup = createNode(

      "div",

      "",

      "export-button-group"

    );

    exportButtonGroup.append(

      fhirPreviewButton,

      printButton

    );

    printBar.append(

      counter,

      exportButtonGroup

    );

    dialog.append(printBar);


    // Selected report preview

    const preview = createNode(
      "article",
      "",
      "export-preview"
    );

    preview.id = "exportPreview";

    dialog.append(preview);


    // Preset change

    presetSelect.addEventListener("change", () => {

      const mode = presetSelect.value;

      if (presets[mode]) {

        applySelection(
          presets[mode],
          mode
        );

      }

    });


    // -------------------------------------------------
    // 13 Selection management
    // -------------------------------------------------

    function applySelection(ids, mode) {

      const selected = new Set(ids);

      for (const [id, input] of checkboxes) {

        input.checked = selected.has(id);

      }

      presetSelect.value = mode;

      renderExport();

    }


    function getSelected() {

      return Array.from(checkboxes)

        .filter(([, input]) => input.checked)

        .map(([id]) => id);

    }


    // -------------------------------------------------
    // 14 Render selected report
    // -------------------------------------------------

    function renderExport() {

      const selected = getSelected();

      preview.replaceChildren();

      printButton.disabled = true;
      fhirPreviewButton.disabled = true;

      counter.textContent =

        selected.length +
        " of " +
        exportOptions.length +
        " sections selected";

      if (!selected.length) {

        appendLine(

          preview,

          "Select at least one section to generate a report.",

          "export-empty"

        );

        return false;

      }

      try {

        const daily = review();

        const header = createNode(
          "header",
          "",
          "export-report-header"
        );

        header.append(

          createNode(
            "div",
            "SUPPLEMENT MEMORY",
            "export-brand"
          ),

          createNode(
            "h2",
            "Visit summary"
          )

        );

        appendLine(
          header,
          "Generated: " + generatedDate()
        );

        appendLine(

          header,

          "Patient-selected information · " +
          "Partial health summary"

        );

        if (!record.live) {

        appendLine(

            header,

    "For demonstration purposes only · Fictional patient data",

    "export-demo-label"

  );

} else {

  appendLine(

    header,

    "SMART on FHIR · Patient-selected clinical information",

    "export-demo-label"

  );

}

        preview.append(header);


        const renderers = {

          patient: () =>
            patientSection(),

          contact: () =>
            contactSection(),

          safety: () =>
            safetySection(daily),

          interactions: () =>
            interactionSection(daily),

          effects: () =>
            adverseEffectsSection(),

          supplements: () =>
            supplementSection(daily),

          medications: () =>
            clinicalSection(
              "Prescription medications",
              0
            ),

          history: () =>
            historySection(),

          allergies: () =>
            clinicalSection(
              "Allergy records",
              1
            ),

          conditions: () =>
            clinicalSection(
              "Conditions",
              2
            ),

          observations: () =>
            clinicalSection(
              "Observations",
              3
            ),

          immunizations: () =>
            clinicalSection(
              "Immunizations",
              4
            )

        };


        for (const id of selected) {

          const section = renderers[id]();

          section.dataset.exportSection = id;

          preview.append(section);

        }

        preview.append(
          limitationSection()
        );

        printButton.disabled = false;
        fhirPreviewButton.disabled = false;

        return true;

      } catch (error) {

        console.error(
          "Export preview failed:",
          error
        );

        preview.replaceChildren();

        appendLine(

          preview,

          "The report could not be generated. " +
          "Please review the selected information.",

          "export-error"

        );

        return false;

      }

    }


    // -------------------------------------------------
    // 15 Open export
    // -------------------------------------------------

    function openExport() {

      // Reset selections for every new export.
      // Do not retain selections between patients.

      applySelection(
        presets.default,
        "default"
      );

      if (!dialog.open) {

        dialog.showModal();

      }

      dialog.scrollTop = 0;

    }


    // -------------------------------------------------
    // 16 Print or save as PDF
    // -------------------------------------------------
    // ---------------------------------------------------
// Local FHIR Bundle preview
// ---------------------------------------------------

    function openFHIRPreview() {

    if (!getSelected().length) {
        return;
    }

    if (!renderExport()) {
        return;
    }

    try {

        const bundle = buildSelectedFHIRBundle(

        record,

        getSelected(),

        preview

        );

        const composition =
        bundle.entry[0].resource;

        const patient =
        bundle.entry[1].resource;

        const json = JSON.stringify(
        bundle,
        null,
        2
        );
        // Capture the reviewed document context

        const reviewedRecord = record;

        const reviewedPatientId = record.patient.id;

        const reviewedRevision = revision;

        const reviewedProducts = JSON.stringify(
        Array.from(products.entries())
        );

        const reviewedSelection = JSON.stringify(
        getSelected()
        );

        function previewIsCurrent() {

        return (

            record === reviewedRecord &&

            record?.live === true &&

            record.patient?.id === reviewedPatientId &&

            revision === reviewedRevision &&

            JSON.stringify(
            Array.from(products.entries())
            ) === reviewedProducts &&

            JSON.stringify(
            getSelected()
            ) === reviewedSelection

        );

        }


        // Create local preview dialog

        const fhirDialog = createNode(

        "dialog",

        "",

        "fhir-preview-dialog"

        );

        fhirDialog.id = "fhirPreviewDialog";

        fhirDialog.setAttribute(

        "aria-labelledby",

        "fhirPreviewTitle"

        );


        // Header

        const header = createNode(

        "div",

        "",

        "fhir-preview-header"

        );

        const title = createNode(

        "h2",

        "FHIR Bundle preview"

        );

        title.id = "fhirPreviewTitle";

        const closeButton = createButton(

        "Back to selection",

        () => fhirDialog.close(),

        "export-secondary"

        );

        header.append(

        title,

        closeButton

        );

        fhirDialog.append(header);


        // Local processing notice

        appendLine(

        fhirDialog,

        "Local preview only. No information has been uploaded.",

        "fhir-local-notice"

        );


        // Bundle overview

        const overview = createNode(

        "div",

        "",

        "fhir-overview"

        );

        const facts = [

        [
            "Resource type",
            bundle.resourceType
        ],

        [
            "Bundle type",
            bundle.type
        ],

        [
            "FHIR resources",
            bundle.entry.length
        ],

        [
            "Selected sections",
            getSelected().length
        ],

        [
            "Total sections",
            composition.section.length
        ],

        [
            "Document size",
            (
            new Blob([json]).size / 1024
            ).toFixed(2) + " KB"
        ]

        ];

        for (const [label, value] of facts) {

        const card = createNode(

            "div",

            "",

            "fhir-overview-card"

        );

        card.append(

            createNode("span", label),

            createNode("strong", value)

        );

        overview.append(card);

        }

        fhirDialog.append(overview);


        // Patient identity disclosure

        fhirDialog.append(

        createNode(
            "h3",
            "Patient information included"
        )

        );

        const identity = createNode(

        "ul",

        "",

        "fhir-identity-list"

        );

        const identityFields = [

        [
            "Patient name",
            !!patient.name?.length
        ],

        [
            "Birth date",
            !!patient.birthDate
        ],

        [
            "Administrative gender",
            !!patient.gender
        ],

        [
            "Phone and address section",
            getSelected().includes("contact")
        ]

        ];

        for (const [label, included] of identityFields) {

        identity.append(

            createNode(

            "li",

            label + " · " +

            (included ? "Included" : "Excluded")

            )

        );

        }

        fhirDialog.append(identity);


        // Section overview

        fhirDialog.append(

        createNode(
            "h3",
            "Document sections"
        )

        );

        const sectionList = createNode(

        "ol",

        "",

        "fhir-section-list"

        );

        for (const section of composition.section) {

        sectionList.append(

            createNode(
            "li",
            section.title
            )

        );

        }

        fhirDialog.append(sectionList);


        // Privacy notice

        appendLine(

        fhirDialog,

        "Review all selected information before sharing. " +
        "Clinical narratives and interaction results may " +
        "contain sensitive or identifying information.",

        "export-privacy"

        );


        // JSON preview

        const details = createNode(

        "details",

        "",

        "fhir-json-details"

        );

        const summary = createNode(

        "summary",

        "View FHIR JSON"

        );

        const pre = createNode(

        "pre",

        json,

        "fhir-json"

        );

        pre.id = "fhirBundleJSON";

        details.append(

        summary,

        pre

        );

        fhirDialog.append(details);


        // FHIR status note

        appendLine(

        fhirDialog,

        "FHIR R4 document prototype. " +
        "Full IPS profile conformance has not been validated.",

        "export-note"

        );

        // ---------------------------------------------------
        // Verify Health Link document locally
        // ---------------------------------------------------

        const verifyShareButton = createButton(

        "Verify sharing content",

        () => {

            try {

            const prepared =
                prepareHealthLinkDocument(json);

            const decoded =
                new TextDecoder().decode(prepared.bytes);

            const identical =
                decoded === json &&
                decoded === pre.textContent;

            if (!identical) {

                throw new Error(
                "Preview and sharing content differ."
                );

            }

            shareResult.textContent =
                "Verification successful. " +
                "Sharing content matches the preview. " +
                "No information has been uploaded.";

            console.table({

                PreviewMatched: identical,

                ResourceCount: prepared.resourceCount,

                SectionCount: prepared.sectionCount,

                DocumentSizeBytes: prepared.size,

                Encoding: "UTF-8"

            });

            } catch (error) {

            shareResult.textContent =
                "Verification failed. Please review your selection.";

            console.error(
                "Sharing content verification failed.",
                error.message
            );

            }

        },

        "export-primary"

        );

        verifyShareButton.id = "verifyShareContent";

        const shareResult = createNode(

        "div",

        "",

        "fhir-local-notice"

        );

        shareResult.id = "shareVerificationResult";

        shareResult.setAttribute("aria-live", "polite");

        fhirDialog.append(

        verifyShareButton,

        shareResult

        );
        // ---------------------------------------------------
        // Confirm sharing - local simulation
        // ---------------------------------------------------

        const confirmShareButton = createButton(

        "Confirm sharing (local test)",

        async () => {

            if (
            !previewIsCurrent() ||
            pre.textContent !== json
            ) {

            shareResult.textContent =
                "The information has changed. " +
                "Please generate a new preview.";

            confirmShareButton.disabled = true;

            return;

            }

            const confirmed = window.confirm(

            "Have you reviewed the selected information?\n\n" +

            "This local test will encrypt and verify " +
            "your selected document.\n\n" +

            "No information will be uploaded."

            );

            if (!confirmed) {

            shareResult.textContent =
                "Sharing cancelled.";

            return;

            }

            confirmShareButton.disabled = true;

            shareResult.textContent =
            "Encrypting and verifying your document…";

            try {

            const result = await createHealthLink(

                reviewedRecord,

                json,

                true

            );

            if (
                !previewIsCurrent() ||
                !fhirDialog.open ||
                pre.textContent !== json
            ) {

                shareResult.textContent =
                "The preview is no longer current.";

                return;

            }

            if (
                result.EncryptionSuccessful &&
                result.ContentIdentical &&
                result.Uploaded === false
            ) {

                shareResult.textContent =
                "Local sharing test successful. " +
                "Your selected document was encrypted " +
                "and verified. Nothing was uploaded.";

                console.table(result);

            } else {

                throw new Error("Verification failed.");

            }

            } catch (error) {

            shareResult.textContent =
                "Sharing verification failed. " +
                "Please generate a new preview.";

            console.warn(
                "Local sharing test failed."
            );

            } finally {

            confirmShareButton.disabled =
                !previewIsCurrent() ||
                pre.textContent !== json;

            }

        },

        "export-primary"

        );

        confirmShareButton.id = "confirmLocalShare";

        fhirDialog.append(confirmShareButton);
        // =====================================================
        // Remote Health Link sharing controls
        // =====================================================

        const remoteControls = createNode(
        "section",
        "",
        "fhir-remote-controls"
        );

        remoteControls.append(
        createNode("h3", "Create a SMART Health Link")
        );

        appendLine(
        remoteControls,
        "Creating a Health Link uploads your encrypted " +
        "document to api.vaxx.link. Anyone with the " +
        "complete link or QR code may access the shared " +
        "information. Closing this app does not revoke " +
        "the link.",
        "export-privacy"
        );

        // Patient acknowledgement

        const consentLabel = createNode(
        "label",
        "",
        "fhir-consent-label"
        );

        const consent = document.createElement("input");

        consent.type = "checkbox";

        consent.id = "healthLinkConsent";

        consent.checked = false;

        consentLabel.append(

        consent,

        createNode(
            "span",
            "I have reviewed the selected information " +
            "and understand how it will be shared."
        )

        );

        remoteControls.append(consentLabel);

        // Sharing status

        const remoteStatus = createNode(
        "p",
        "",
        "fhir-remote-status"
        );

        remoteStatus.id = "remoteSharingStatus";

        remoteStatus.setAttribute("role", "status");

        // Remote sharing button

        const createLinkButton = createButton(

        "Create Health Link",

        async () => {

            if (!ALLOW_HOSTED_SHARING) {

            remoteStatus.textContent =
                "Remote sharing is currently disabled.";

            return;

            }

            if (
            !consent.checked ||
            !previewIsCurrent() ||
            pre.textContent !== json ||
            !fhirDialog.open
            ) {

            remoteStatus.textContent =
                "Please review your current information " +
                "and confirm sharing.";

            return;

            }

            const confirmed = window.confirm(

            "Create a SMART Health Link?\n\n" +

            "Your encrypted document will be uploaded " +
            "to api.vaxx.link.\n\n" +

            "Anyone with the complete link or QR code " +
            "may access this information.\n\n" +

            "Use synthetic patient data only."

            );

            if (!confirmed) {

            remoteStatus.textContent =
                "Sharing cancelled.";

            return;

            }

            createLinkButton.disabled = true;

            consent.disabled = true;

            remoteStatus.textContent =
            "Preparing your encrypted document…";

            try {

            const result = await createHealthLink(

            reviewedRecord,

            json,

            false,

            () =>
                fhirDialog.open &&
                consent.checked &&
                previewIsCurrent() &&
                pre.textContent === json

            );

            if (
            result?.Uploaded &&
            result?.viewer &&
            fhirDialog.open &&
            previewIsCurrent()
            ) {

            displayHealthLink(result.viewer);

            } else {

            throw new Error("Sharing result unavailable.");

            }


            remoteStatus.textContent =
                "Health Link created successfully.";

            } catch (error) {

            remoteStatus.textContent =
                "Sharing did not finish. Check the sharing " +
                "status before trying again.";

            console.warn(
                "Health Link creation failed.",
                error.name
            );

            } finally {

            consent.disabled = false;

            consent.checked = false;

            createLinkButton.disabled = true;

            }

        },

        "export-primary"

        );

        createLinkButton.id = "createSelectedHealthLink";

        createLinkButton.disabled = true;

        // Update button availability

        consent.addEventListener("change", () => {

        createLinkButton.disabled = !(

            ALLOW_HOSTED_SHARING &&

            consent.checked &&

            previewIsCurrent() &&

            pre.textContent === json

        );

        });

        if (!ALLOW_HOSTED_SHARING) {

        remoteStatus.textContent =
            "Remote sharing is disabled. " +
            "Local preview and encryption testing " +
            "remain available.";

        }

        remoteControls.append(
        createLinkButton,
        remoteStatus
        );

        fhirDialog.append(remoteControls);
        // =====================================================
        // Health Link result panel
        // =====================================================

        const resultPanel = createNode(
        "section",
        "",
        "health-link-result"
        );

        resultPanel.id = "selectedHealthLinkResult";

        resultPanel.hidden = true;

        fhirDialog.append(resultPanel);


        function clearHealthLinkResult() {

        resultPanel.replaceChildren();

        resultPanel.hidden = true;

        }


        function displayHealthLink(viewer, demo = false) {

        clearHealthLinkResult();

        if (!demo) {

            const url = new URL(viewer);

            if (
            url.origin !== "https://viewer.tcpdev.org" ||
            url.pathname !== "/shlink.html" ||
            !url.hash.startsWith("#shlink:/")
            ) {

            throw new Error("Unexpected viewer URL.");

            }

        }

        resultPanel.hidden = false;

        resultPanel.append(

            createNode(
            "h3",
            demo
                ? "SMART Health Link demonstration"
                : "Your SMART Health Link"
            )

        );

        appendLine(

            resultPanel,

            demo
            ? "Local demonstration only. No health data included."
            : "Scan the QR code or copy your private link."

        );


        // QR Code

        const qrHolder = createNode(
            "div",
            "",
            "selected-health-qr"
        );

        resultPanel.append(qrHolder);

        new QRCode(qrHolder, {

            text: viewer,

            width: 240,

            height: 240,

            correctLevel: QRCode.CorrectLevel.L

        });

        qrHolder.removeAttribute("title");


        // Action buttons

        const linkActions = createNode(
            "div",
            "",
            "health-link-actions"
        );

        const actionStatus = createNode(
            "p",
            "",
            "health-link-action-status"
        );

        actionStatus.setAttribute("role", "status");


        const copyButton = createButton(

            "Copy Link",

            async () => {

            try {

                await navigator.clipboard.writeText(viewer);

                actionStatus.textContent =
                "Link copied to clipboard.";

            } catch {

                actionStatus.textContent =
                "Unable to copy the link.";

            }

            },

            "export-secondary"

        );


        const openButton = createButton(

            "Open recipient view",

            () => {

            if (demo) return;

            window.open(
                viewer,
                "_blank",
                "noopener,noreferrer"
            );

            },

            "export-secondary"

        );


        const clearButton = createButton(

            "Clear displayed link",

            () => {

            clearHealthLinkResult();

            remoteStatus.textContent = demo
                ? "Local demonstration cleared."
                : "Link cleared from this screen. " +
                "The hosted link has not been revoked.";

            },

            "export-secondary"

        );

        copyButton.disabled = demo;

        openButton.disabled = demo;

        linkActions.append(

            copyButton,

            openButton,

            clearButton

        );

        resultPanel.append(

            linkActions,

            actionStatus

        );

        appendLine(

            resultPanel,

            "Only share your health link with people you trust.",

            "health-link-warning"

        );

        resultPanel.scrollIntoView({

            behavior: "smooth",

            block: "end"

        });

        }


        // Local demonstration button

        if (!ALLOW_HOSTED_SHARING) {

        const demoQRButton = createButton(

            "Preview QR Code (local test)",

            async () => {

            try {

                if (!window.QRCode) {

                await loadScript(
                    "https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js"
                );

                }

                if (!fhirDialog.open) return;

                displayHealthLink(

                "Supplement Memory - Local QR Demonstration",

                true

                );

            } catch {

                remoteStatus.textContent =
                "QR Code preview unavailable.";

            }

            },

            "export-secondary"

        );

        demoQRButton.id = "previewLocalQR";

        remoteControls.append(demoQRButton);

        }
        // Remove sensitive preview content on close

        fhirDialog.addEventListener(

        "close",

        () => {

            fhirDialog.replaceChildren();

            fhirDialog.remove();

        },

        { once: true }

        );

        document.body.append(fhirDialog);

        fhirDialog.showModal();

        console.info(
        "Local FHIR Bundle preview generated."
        );

    } catch (error) {

        console.error(
        "FHIR Bundle generation failed.",
        error.message
        );

        alert(

        "The FHIR document could not be generated. " +
        "Please check your selection."

        );

    }

    }
    function printSelected() {

      if (!getSelected().length) {
        return;
      }

      if (!renderExport()) {
        return;
      }

      window.print();

    }


    // -------------------------------------------------
    // 17 Clear temporary content
    // -------------------------------------------------

    dialog.addEventListener("close", () => {

      preview.replaceChildren();

      printButton.disabled = true;
      fhirPreviewButton.disabled = true;

    });


    console.info(
      "Supplement Memory export module loaded."
    );

  }


  // ---------------------------------------------------
  // 18 Start
  // ---------------------------------------------------

  if (document.readyState === "loading") {

    document.addEventListener(

      "DOMContentLoaded",

      initializeExport,

      { once: true }

    );

  } else {

    initializeExport();

  }

})();