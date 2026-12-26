async function createHealthLink(
  data,
  reviewedJSON,
  localOnly = true,
  isCurrent = null
) {

  if (!data?.live || data !== record) {
    throw new Error("Current SMART session required.");
  }

  if (localOnly !== true && !ALLOW_HOSTED_SHARING) {
    throw new Error("Hosting disabled.");
  }

  const prepared =
    prepareHealthLinkDocument(reviewedJSON);

  const status =
    document.getElementById("share-status");

  const jose = await import(
    "https://cdn.jsdelivr.net/npm/jose@4.15.5/+esm"
  );

  const keyBytes = crypto.getRandomValues(
    new Uint8Array(32)
  );

  const key = base64url(keyBytes);

  const token = await new jose.CompactEncrypt(
    prepared.bytes
  )
    .setProtectedHeader({
      alg: "dir",
      enc: "A256GCM",
      cty: "application/fhir+json"
    })
    .encrypt(keyBytes);

  // Local verification before hosting

  const decrypted = await jose.compactDecrypt(
    token,
    keyBytes
  );

  const restored = new TextDecoder().decode(
    decrypted.plaintext
  );

  if (restored !== reviewedJSON) {
    throw new Error("Document verification failed.");
  }

  // Stop here during local testing

  if (localOnly !== false) {

    return {

      EncryptionSuccessful: true,

      ContentIdentical: true,

      ResourceCount: prepared.resourceCount,

      SectionCount: prepared.sectionCount,

      Uploaded: false

    };

  }

  if (!ALLOW_HOSTED_SHARING ||
      data !== record ||
      !record.live) {

    throw new Error("Hosting unavailable.");

  }
      // Final validation before remote hosting

      function assertSharingCurrent() {

        if (
          !ALLOW_HOSTED_SHARING ||
          !record?.live ||
          data !== record ||
          typeof isCurrent !== "function" ||
          !isCurrent()
        ) {

          throw new Error(
            "Sharing context changed. Generate a new preview."
          );

        }

      }

      assertSharingCurrent();

      // Load QR Code library only when required

      if (!window.QRCode) {

        await loadScript(
          "https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js"
        );

      }

      if (typeof window.QRCode !== "function") {

        throw new Error("QR Code library unavailable.");

      }

      assertSharingCurrent();
      status.textContent = "Hosting the encrypted file…";
      var created = await fetch("https://api.vaxx.link/api/shl", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}"
      });
      if (!created.ok) throw new Error("Could not create a health link (" + created.status + ").");
      var shl = await created.json();
      if (
        typeof shl?.id !== "string" ||
        !shl.id ||
        typeof shl?.managementToken !== "string" ||
        !shl.managementToken
      ) {

        throw new Error("Invalid hosting response.");

      }

      assertSharingCurrent();
      var uploaded = await fetch("https://api.vaxx.link/api/shl/" + encodeURIComponent(shl.id) + "/file", {
        method: "POST",
        headers: {
          "content-type": "application/fhir+json",
          authorization: "Bearer " + shl.managementToken
        },
        body: token
      });
      if (!uploaded.ok) throw new Error("Could not host the encrypted summary (" + uploaded.status + ").");

      var payload = {
        url: "https://api.vaxx.link/api/shl/" + shl.id,
        key: key,
        label: "Visit summary • synthetic patient"
      };
      var shlink = "shlink:/" + base64url(JSON.stringify(payload));
      var viewer = "https://viewer.tcpdev.org/shlink.html#" + shlink;

      // Return the generated link to the preview dialog

      assertSharingCurrent();

      return {

        viewer: viewer,

        Uploaded: true

      };
    }

    function drawQr(text) {
      var holder = document.getElementById("qr");
      holder.style.display = "block";
      holder.textContent = "";
      new QRCode(holder, {
        text: text,
        width: 240,
        height: 240,
        correctLevel: QRCode.CorrectLevel.L
      });
    }


    function base64url(value) {
      var bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
      var binary = "";
      bytes.forEach(function (byte) { binary += String.fromCharCode(byte); });
      return btoa(binary).replace(/=+$/g, "").replace(/\+/g, "-").replace(/\//g, "_");
    }


// A compact document with human-readable sections, not a validated IPS.
function ipsBundle(data){
 const uuid=()=>crypto.randomUUID();
 const now=new Date().toISOString();
 const patient={resourceType:"Patient",id:uuid(),name:[{text:$("name").textContent}],birthDate:data.patient.birthDate};
 const subject={reference:"urn:uuid:"+patient.id};
 const escape=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
 function narrative(title,code,lines){
  return {title,code:{coding:[{system:"http://loinc.org",code}]},text:{status:"additional",
  div:'<div xmlns="http://www.w3.org/1999/xhtml">'+lines.filter(Boolean).map(l=>"<p>"+escape(l)+"</p>").join("")+"</div>"}};
 }
 const {items,totals}=review();
 const supplementLines=[...items.map(x=>x[1]),...totals.map(t=>t.label+" from "+t.sources)];
 const sections=data.sections.map((s,i)=>narrative(headings[i],codes[i],[s.note,...s.lines]));
 sections[0]=narrative("Medications and patient-reported supplements","10160-0",[
  "Patient-reported supplements (fictional)",...(supplementLines.length?supplementLines:["No supplements entered."]),
  "Totals cover listed products only. Multiple sources do not establish excess.",
  "Prescription orders (first page only, actual use unconfirmed)",data.sections[0].note,...data.sections[0].lines]);
 const composition={resourceType:"Composition",id:uuid(),status:"final",type:{coding:[{system:"http://loinc.org",code:"60591-5"}]},
 subject,date:now,author:[subject],title:"Visit summary · synthetic data · first page only",section:sections};
 return {resourceType:"Bundle",type:"document",identifier:{system:"urn:ietf:rfc:3986",value:"urn:uuid:"+uuid()},timestamp:now,
 entry:[composition,patient].map(resource=>({fullUrl:"urn:uuid:"+resource.id,resource}))};
}
// =====================================================
// Supplement Memory
// Patient-selected FHIR document
// Local preview only
// =====================================================


// -----------------------------------------------------
// 01 Convert selected report elements to safe XHTML
// -----------------------------------------------------

function selectedSectionXHTML(section) {

  const namespace =
    "http://www.w3.org/1999/xhtml";

  const xmlDocument =
    document.implementation.createDocument(
      namespace,
      "div",
      null
    );

  const root = xmlDocument.documentElement;

  const allowedTags = new Set([

    "p",
    "div",
    "strong",
    "ul",
    "ol",
    "li",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "h4",
    "span",
    "br"

  ]);

  function copyNode(source, destination) {

    // Preserve plain text

    if (source.nodeType === Node.TEXT_NODE) {

      destination.appendChild(

        xmlDocument.createTextNode(
          source.textContent
        )

      );

      return;

    }

    if (source.nodeType !== Node.ELEMENT_NODE) {
      return;
    }

    const tag = source.tagName.toLowerCase();

    // Section title is stored separately

    if (tag === "h3") {
      return;
    }

    // Never include interface controls or scripts

    if ([

      "button",
      "input",
      "select",
      "script",
      "style",
      "iframe"

    ].includes(tag)) {

      return;

    }

    // Convert links to plain text

    if (tag === "a") {

      const paragraph =
        xmlDocument.createElementNS(
          namespace,
          "p"
        );

      paragraph.textContent =
        source.textContent.trim();

      destination.appendChild(paragraph);

      return;

    }

    const safeTag =
      allowedTags.has(tag) ? tag : "div";

    const target =
      xmlDocument.createElementNS(
        namespace,
        safeTag
      );

    for (const child of source.childNodes) {

      copyNode(child, target);

    }

    destination.appendChild(target);

  }

  for (const child of section.childNodes) {

    copyNode(child, root);

  }

  if (!root.textContent.trim()) {

    throw new Error(
      "Selected section contains no report content."
    );

  }

  return new XMLSerializer()
    .serializeToString(root);

}


// -----------------------------------------------------
// 02 Generate patient-selected FHIR Bundle
// -----------------------------------------------------

function buildSelectedFHIRBundle(
  data,
  selected,
  preview
) {

  if (!data?.patient) {

    throw new Error(
      "Patient information unavailable."
    );

  }

  if (
    !Array.isArray(selected) ||
    !selected.length
  ) {

    throw new Error(
      "Select at least one section."
    );

  }

  if (!preview) {

    throw new Error(
      "Export preview unavailable."
    );

  }

  const allowed = new Set([

    "patient",
    "contact",
    "safety",
    "interactions",
    "effects",
    "supplements",
    "medications",
    "history",
    "allergies",
    "conditions",
    "observations",
    "immunizations"

  ]);

  const selection = new Set(selected);

  if (
    selection.size !== selected.length ||
    selected.some(id => !allowed.has(id))
  ) {

    throw new Error(
      "Invalid export selection."
    );

  }

  const uuid = () => crypto.randomUUID();

  const now = new Date().toISOString();

  // ---------------------------------------------------
  // Patient resource
  // ---------------------------------------------------

  const patient = {

    resourceType: "Patient",

    id: uuid()

  };

  // Include identity only when selected

  if (selection.has("patient")) {

    if (data.patient.name?.length) {

      const sourceName = data.patient.name[0];

      const nameText =

        sourceName.text ||

        [

          ...(sourceName.given || []),

          sourceName.family

        ].filter(Boolean).join(" ");

      if (nameText) {

        patient.name = [

          {
            text: nameText
          }

        ];

      }

    }

    if (data.patient.birthDate) {

      patient.birthDate =
        data.patient.birthDate;

    }

    if (data.patient.gender) {

      patient.gender =
        data.patient.gender;

    }

  }

  // Contact information is included only in the
  // selected narrative below, using the exact preview.
  // Do not copy extra Patient.telecom or address fields.

  const patientReference = {

    reference: "urn:uuid:" + patient.id

  };


  // ---------------------------------------------------
  // Document author
  // ---------------------------------------------------

  const device = {

    resourceType: "Device",

    id: uuid(),

    deviceName: [

      {

        name: "Supplement Memory",

        type: "user-friendly-name"

      }

    ]

  };


  // ---------------------------------------------------
  // FHIR Composition sections
  // ---------------------------------------------------

  const sections = [];

  const previewSections = Array.from(

    preview.querySelectorAll(
      "[data-export-section]"
    )

  );

  if (
    previewSections.length !== selection.size
  ) {

    throw new Error(
      "Selection and preview do not match."
    );

  }

  for (const id of selected) {

    const matchingSections =
      previewSections.filter(section =>

        section.dataset.exportSection === id

      );

    if (matchingSections.length !== 1) {

      throw new Error(
        "Missing or duplicated section: " + id
      );

    }

    const source = matchingSections[0];

    const title = source.querySelector(
      "h3"
    )?.textContent.trim();

    if (!title) {

      throw new Error(
        "Missing section title."
      );

    }

    const section = {

      title: title,

      text: {

        status: "additional",

        div: selectedSectionXHTML(source)

      }

    };

    sections.push(section);

  }


  // ---------------------------------------------------
  // Always include data sources and limitations
  // ---------------------------------------------------

  const limitations = preview.querySelector(
    ".export-limitations"
  );

  if (!limitations) {

    throw new Error(
      "Data limitations are missing."
    );

  }

  sections.push({

    title: "Data sources and limitations",

    text: {

      status: "additional",

      div: selectedSectionXHTML(limitations)

    }

  });


  // ---------------------------------------------------
  // Composition resource
  // ---------------------------------------------------

  const composition = {

    resourceType: "Composition",

    id: uuid(),

    status: "final",

    type: {

      coding: [

        {

          system: "http://loinc.org",

          code: "60591-5",

          display: "Patient summary Document"

        }

      ],

      text: "Patient-selected supplement and visit summary"

    },

    subject: patientReference,

    date: now,

    author: [

      {

        reference:
          "urn:uuid:" + device.id

      }

    ],

    title:
      "Supplement Memory · Patient-selected visit summary",

    section: sections

  };


  // ---------------------------------------------------
  // Assemble FHIR Document Bundle
  // ---------------------------------------------------

  const bundle = {

    resourceType: "Bundle",

    type: "document",

    identifier: {

      system: "urn:ietf:rfc:3986",

      value: "urn:uuid:" + uuid()

    },

    timestamp: now,

    entry: [

      composition,

      patient,

      device

    ].map(resource => ({

      fullUrl: "urn:uuid:" + resource.id,

      resource: resource

    }))

  };

  return bundle;

}

// =====================================================
// Prepare the exact patient-reviewed FHIR document
// Local processing only
// =====================================================

function prepareHealthLinkDocument(json) {

  if (typeof json !== "string" || !json.trim()) {

    throw new Error("FHIR document unavailable.");

  }

  const bundle = JSON.parse(json);

  if (
    bundle.resourceType !== "Bundle" ||
    bundle.type !== "document" ||
    !Array.isArray(bundle.entry) ||
    bundle.entry[0]?.resource?.resourceType !==
      "Composition"
  ) {

    throw new Error("Invalid FHIR document structure.");

  }

  const composition = bundle.entry[0].resource;

  if (
    !Array.isArray(composition.section) ||
    !composition.section.length
  ) {

    throw new Error("No document sections available.");

  }

  // Preserve the original reviewed JSON

  const bytes = new TextEncoder().encode(json);

  return {

    bytes,

    resourceCount: bundle.entry.length,

    sectionCount: composition.section.length,

    size: bytes.length

  };

}
