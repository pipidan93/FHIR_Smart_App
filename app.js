"use strict";
// Keep the starter's optional hosting workflow off for local development.
const ALLOW_HOSTED_SHARING = true;
function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}
const $=id=>document.getElementById(id);
const element=(tag,text,cls="")=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const types=["MedicationRequest","AllergyIntolerance","Condition","Observation","Immunization"];
const headings=["Prescription orders","Allergy records","Conditions","Observations","Immunizations"];
const codes=["10160-0","48765-2","11450-4","30954-2","11369-6"];
const products=new Map();
let record, revision=0;
const missing="Not recorded";
const term=c=>c?.text||c?.coding?.find(x=>x.display)?.display||c?.coding?.find(x=>x.code)?.code;
function clinicalLine(r){
 const q=r.valueQuantity;
 const result=q?.value!=null?[q.comparator,q.value,q.unit||q.code||"(unit not recorded)"].filter(x=>x!=null).join(" "):
 r.valueString||term(r.valueCodeableConcept)||r.valueBoolean?.toString();
 const label=term(r.medicationCodeableConcept)||r.medicationReference?.display||term(r.code)||term(r.vaccineCode)||missing;
 const fields=[label,r.status||term(r.clinicalStatus),term(r.verificationStatus),r.effectiveDateTime||r.authoredOn||r.occurrenceDateTime];
 if(r.resourceType==="Observation")fields.push(result||"Value unavailable in this view");
 return fields.filter(Boolean).join(" · ");
}
async function search(client, type, id) {

  try {
    const params = new URLSearchParams();

    params.set("patient", id);
    params.set("_count", "20");

    if (type === "MedicationRequest") {
      params.set("status", "active");
    }

    const b = await client.request(
      type + "?" + params.toString()
    );

    if (b?.resourceType !== "Bundle") {
      throw Error();
    }

    const list = (b.entry || [])
      .map(e => e.resource)
      .filter(r => r?.resourceType === type);

    const rows = list.filter(r => {

      const reference =
        r.subject?.reference ||
        r.patient?.reference ||
        "";

      return reference
        .split("/")
        .slice(-2)
        .join("/") === "Patient/" + id;

    }).slice(0, 20);

    const partial = Boolean(
      list.length !== rows.length ||
      b.link?.some(l => l.relation === "next") ||
      b.total > rows.length
    );

    const medications =
      type === "MedicationRequest"
        ? rows.filter(r =>
            r.status === "active" &&
            r.doNotPerform !== true
          )
        : [];
    return {
      lines: rows.map(clinicalLine),
      medications,
      partial,
      available: true,
      note: partial
        ? "Partial view. Additional records omitted."
        : rows.length
          ? ""
          : "No records returned for this search."

    };

  } catch {
    return {
      lines: [],
      medications: [],
      partial: true,
      available: false,
      note: "Request unavailable."
    };

  }
}
async function loadSummary(client) {
  const id = client.patient.id;
  if (!id) {
    throw Error();
  }
  // Retrieve FHIR patient
  const patient = await client.patient.read();
  if (
    patient.id !== id ||
    patient.resourceType !== "Patient"
  ) {
    throw Error();
  }
  // Retrieve clinical resources
  const sections = await Promise.all(
    types.map(
      type => search(client, type, id)
    )
  );
  // Clear previous in-memory data
  products.clear();
  logs.clear();
  // Initialize patient-specific session
  initializeProductSession(
    client,
    patient
  );
  // Display patient and clinical information
  showSummary({
    patient,
    sections,
    live: true
  });
  // Restore supplements after patient initialization
  const restored = restoreProductSession();
  // Recalculate totals and interactions
  if (restored) {
    try {
      render();
    } catch (error) {
      products.clear();
      clearProductSession();
      initializeProductSession(client, patient);
      restoreProductSession();
      render();
      console.warn(
        "Stored supplements were incompatible with the catalogue."
      );
    }
  }
}
function showContact(p){
 const preferred=xs=>xs.find(x=>x.use==="home")||xs[0];
 const address=preferred((p.address||[]).filter(x=>x.use!=="old"&&(x.text||x.line?.length||x.city||x.state||x.postalCode||x.country)));
 const phone=preferred((p.telecom||[]).filter(x=>x.system==="phone"&&x.use!=="old"&&x.value));
 const formatted=address?.text||[...(address?.line||[]),address?.city,address?.state,address?.postalCode,address?.country].filter(Boolean).join(", ");
 $("gender").textContent=" · Gender · "+(p.gender?p.gender[0].toUpperCase()+p.gender.slice(1):missing);
 $("phone").textContent="Phone · "+(phone?.value||missing);
 $("address").textContent="Address · "+(formatted||missing);
}
function showSummary(data){
 products.clear();logs.clear();setupDates();

 record=data;
 $("history-status").textContent = "";

if (!record.live) {
  loadHistory();
}
 showContact(data.patient);
 const p=data.patient,n=p.name?.find(x=>x.use==="official")||p.name?.[0];
 const age = calculateAge(p.birthDate);

$("manual-age").value = age ?? "";

$("manual-age").readOnly = age !== null;

$("age-source").textContent =
  age !== null
    ? "Calculated from birth date"
    : "Patient-reported age";

 $("name").textContent=n?.text||[...(n?.given||[]),n?.family].filter(Boolean).join(" ")||"Name not recorded";
 $("dob").textContent="Born · "+(p.birthDate||missing);
 $("mode").textContent=data.live?"SMART R4  /  SANDBOX VISIT":"FICTIONAL EXAMPLE  /  OFFLINE DATA";
 $("source").textContent=data.live?"04  /  FHIR R4 SANDBOX":"04  /  FICTIONAL SAMPLE";
 $("welcome").hidden=true;
 $("record").hidden=$("exit").hidden=false;
 $("remote").hidden=!(ALLOW_HOSTED_SHARING && data.live);
 data.sections.forEach(({lines,note},i)=>{
  const d=document.createElement("details");d.open=i<2;
  d.append(element("summary",headings[i]+" · "+(lines.length||"See details")));
  if(note)d.append(element("p",note));
  if(lines.length){const ul=document.createElement("ul");lines.forEach(l=>ul.append(element("li",l)));d.append(ul)}
  $("clinical").append(d);
 });
 render();
}
// Multiply the fixed amount per unit by the units reported per day.
function review(list=products,suffix="/day"){
 const items=[],sums={};
 for(const [id,n] of list){
  const [name,unit,amounts]=catalogue[id];
  items.push([id,name+" · "+n+" "+unit+(n>1?"s":"")+" daily"]);
  for(const [k,v] of Object.entries(amounts)){
   const a=sums[k]??={total:0,sources:[]};
   a.total+=n*v;a.sources.push(name+" "+n*v+" "+units[k]);
  }
 }
 return {
  items,

  totals: Object.entries(sums).map(([k, a]) => ({

    ingredient: k,
    amount: a.total,
    unit: units[k],

    label: k + " · " +
           a.total.toLocaleString("en-US") +
           " " + units[k] + suffix,

    sources: a.sources.join(" + "),
    count: a.sources.length

  }))
};
}
function calculateAge(birthDate) {

  if (!birthDate ||
      !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return null;
  }

  const birth = new Date(birthDate + "T00:00:00");
  const today = new Date();

  if (isNaN(birth.getTime()) ||
      birth > today ||
      birth.getMonth() + 1 !== Number(birthDate.slice(5, 7))) {
    return null;
  }

  let age = today.getFullYear() - birth.getFullYear();

  const month = today.getMonth() - birth.getMonth();

  if (month < 0 ||
      (month === 0 && today.getDate() < birth.getDate())) {
    age--;
  }

  return age;
}
function getPatientAge() {

  const calculatedAge =
    calculateAge(record?.patient?.birthDate);

  if (calculatedAge !== null) {
    return calculatedAge;
  }

  const input = $("manual-age").value;

  if (input === "") {
    return null;
  }

  const age = Number(input);

  if (Number.isInteger(age) &&
      age >= 0 && age <= 120) {
    return age;
  }

  return null;
}
function getApplicableStandard(item) {

  const reference =
    referenceStandards[item.ingredient];

  if (!reference) return null;

  const age = getPatientAge();

  if (age === null) return null;

  if (item.unit !== reference.unit) {
    return null;
  }

  if (
    !Number.isFinite(item.amount) ||
    item.amount < 0
  ) {
    return null;
  }

  const ageGroup = reference.ageGroups.find(

    group =>
      age >= group.minAge &&
      age <= group.maxAge

  );

  if (!ageGroup) return null;

  return {

    ...reference,

    upperLimit: ageGroup.upperLimit

  };

}
// Link age to UL calculation.
function calculateULPercentage(item) {

  const standard = getApplicableStandard(item);

  if (!standard) return null;

  const percentage =
    item.amount / standard.upperLimit * 100;

  return Number(percentage.toFixed(1));

}
function renderSafetyReference(row, item) {

  const age = getPatientAge();

  const standard = getApplicableStandard(item);

  const percentage = calculateULPercentage(item);

  if (!standard || percentage === null) {

    let reason = "UL comparison unavailable";

    if (age === null) {
      reason = "Enter a valid age to review intake.";
    } else if (age < 19) {
      reason = "Adult reference only.";
    } else if (!referenceStandards[item.ingredient]) {
      reason = "No reference configured.";
    } else if (standard && item.unit !== standard.unit) {
      reason = "Unit conversion required.";
    }

    row.append(
      element("div", reason, "ul-unavailable")
    );

    return;
  }

  const box = element("div", "", "safety-box");

  const header = element("div", "", "safety-header");

  header.append(
    element(
      "span",
      "Daily UL: " +
      standard.upperLimit.toLocaleString("en-US") +
      " " + standard.unit
    )
  );

  header.append(
    element(
      "strong",
      percentage + "% of daily UL"
    )
  );

  box.append(header);

  const progress = document.createElement("progress");

  progress.max = 100;
  progress.value = Math.min(percentage, 100);
  progress.className = "ul-progress";

  progress.setAttribute(
    "aria-label",
    item.ingredient + " daily upper limit percentage"
  );

  box.append(progress);

  if (item.amount > standard.upperLimit) {

    progress.classList.add("over-limit");

    box.append(
      element(
        "div",
        "Above daily upper limit. " +
        "Review your intake with a healthcare professional.",
        "ul-warning"
      )
    );

  } else if (item.amount === standard.upperLimit) {

    progress.classList.add("at-limit");

    box.append(
      element(
        "div",
        "Daily upper limit reached.",
        "ul-caution"
      )
    );

  }

  const sourceNote =
  "Supplement intake only. " + standard.note;

  box.append(
    element("div", sourceNote, "ul-note")
  );

  const details = document.createElement("details");

  details.className = "effect-details";

  details.append(
    element("summary", "Potential adverse effects")
  );

  const effectList = document.createElement("ul");

 for (const effect of standard.adverseEffects) {

  effectList.append(
    element("li", effect)
  );

 }

 details.append(effectList);

  box.append(details);

  const link = document.createElement("a");

  link.href = standard.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "View NIH reference";
  link.className = "reference-link";

  box.append(link);

  row.append(box);
}
// Recalculate on every addition or removal and discard stale link displays.
function getMedicationNames() {

  const section = record?.sections?.[0];

  const medications =
    section?.medications || [];

  const names = medications.map(r => {

    return (
      r.medicationCodeableConcept?.text ||
      r.medicationCodeableConcept?.coding
        ?.find(c => c.display)?.display ||
      r.medicationReference?.display ||
      ""
    );

  }).filter(Boolean);

  return [...new Set(names)];
}
function renderInteractions(totals) {

  const container = $("interactions");

  container.replaceChildren();

  const section = record?.sections?.[0];

  if (!section || section.available === false) {

    container.append(
      element(
        "p",
        "Prescription data unavailable. Screening could not be completed.",
        "ul-unavailable"
      )
    );

    return;
  }

  const medications = getMedicationNames();

  if (!medications.length) {

    container.append(
      element(
        "p",
        "No identifiable active prescription orders available.",
        "ul-unavailable"
      )
    );

    return;
  }

  if (!totals.length) {

    container.append(
      element(
        "p",
        "Add supplements to review potential interactions."
      )
    );

    return;
  }

  const results = checkInteractions(
    totals,
    medications
  );

  if (!results.length) {

    container.append(
      element(
        "p",
        "No matches found in the limited interaction rules.",
        "interaction-neutral"
      )
    );

  }

  for (const result of results) {

    const card = element(
      "div",
      "",
      "interaction-card"
    );

    card.append(
      element(
        "strong",
        result.ingredient +
        " + " +
        result.medication
      )
    );

    card.append(
      element("div", result.drugClass, "drug-class")
    );

    card.append(
      element("p", result.risk)
     );

    card.append(
      element("strong", "Suggested action")
    );

    card.append(
      element("p", result.action)
    );

    const link = document.createElement("a");

    link.href = result.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "View NIH reference";
    link.className = "reference-link";

    card.append(link);

    container.append(card);

  }

  const unresolved = (section.medications || [])
    .some(r =>
      !r.medicationCodeableConcept?.text &&
      !r.medicationCodeableConcept?.coding
        ?.some(c => c.display) &&
      !r.medicationReference?.display
    );

  if (section.partial || unresolved) {

    container.append(
      element(
        "p",
        "Some prescription records could not be reviewed.",
        "ul-caution"
      )
    );

  }
}
function render(){
  saveProductSession();
 revision++;$("linkPanel").hidden=true;$("share-status").textContent="";$("share-link").value="";$("openLink").removeAttribute("href");$("qr").replaceChildren();
 const {items,totals}=review();
 $("products").replaceChildren();$("totals").replaceChildren();
 if(!items.length){$("products").append(element("p","No products entered yet."));$("totals").append(element("p","Add products to see daily totals."))}
 for(const [id,label] of items){
  const row=element("div","","row"),remove=element("button","Remove");
  remove.setAttribute("aria-label","Remove "+catalogue[id][0]);
  remove.onclick=()=>{products.delete(id);render()};
  row.append(element("strong",label),remove);$("products").append(row);
 }
 
for (const t of totals) {

  const row = element("div", "", "row");

  row.append(
    element("strong", t.label)
  );

  if (t.count > 1) {

    row.append(
      element(
        "span",
        t.count + " sources",
        "chip"
      )
    );

  }

  row.append(
    element("div", t.sources)
  );

  renderSafetyReference(row, t);

  $("totals").append(row);
}
 renderInteractions(totals);$("message").textContent="";showPeriod();
}
function showStrength(){
 const [,unit,values]=catalogue[Number($("choice").value)||0];
 $("measure").textContent=unit[0].toUpperCase()+unit.slice(1)+"s per day";
 $("strength").textContent="Example per "+unit+" · "+Object.entries(values).map(([k,v])=>k+" "+v+" "+units[k]).join(" / ");
}
for(const group of new Set(catalogue.map(item=>item[3])))$("category").add(new Option(group,group));
function filterProducts(){
 const group=$("category").value;
 $("choice").replaceChildren();
 catalogue.forEach(([name,,,category],i)=>{
  if(!group||group===category)$("choice").add(new Option(name,i));
 });
 showStrength();
}
$("category").onchange=filterProducts;
$("choice").onchange=showStrength;
filterProducts();
$("form").onsubmit=e=>{
 e.preventDefault();const id=Number($("choice").value);
 if(products.has(id)){$("message").textContent="Already listed. Remove it before changing the daily quantity.";return}
 products.set(id,Number($("dose").value));render();
};
$("sample").onclick=()=>{for(const [i,n] of [[0,1],[1,1],[2,2]])if(!products.has(i))products.set(i,n);render()};
$("demo").onclick=()=>{
 showSummary({patient:{name:[{given:["Carmen"],family:"Morgan"}],birthDate:"1993-06-15",gender:"female",address:[{use:"home",line:["123 Example Lane"],city:"Salt Lake City",state:"UT",postalCode:"84101"}],telecom:[{system:"phone",value:"(801) 555-0142"}]},
 sections:[{
  lines: [
    "Hydrochlorothiazide 25 mg · active order",
    "Ciprofloxacin 500 mg · active order"
  ],

  medications: [

    {
      resourceType: "MedicationRequest",
      status: "active",
      intent: "order",
      subject: {
        reference: "Patient/demo"
      },
      medicationCodeableConcept: {
        text: "Hydrochlorothiazide 25 mg"
      }
    },

    {
      resourceType: "MedicationRequest",
      status: "active",
      intent: "order",
      subject: {
        reference: "Patient/demo"
      },
      medicationCodeableConcept: {
        text: "Ciprofloxacin 500 mg"
      }
    }

  ],

  available: true,
  partial: false,
  note: "Fictional orders for interaction testing."
},{lines:[],note:"No records returned for this search."},
 {lines:[],note:"Request unavailable. This section could not be loaded."},{lines:["Hemoglobin A1c · 7.2 %"],note:""},{lines:[],note:"Not recorded"}]});
 $("sample").click();
};
$("exit").onclick = () => {
  // Disable supplement session saving
  clearProductSession();
  // Clear in-memory supplement data
  products.clear();
  logs.clear();
  // Clear existing SMART session
  sessionStorage.clear();
  // Return to login page
  location.replace("./index.html");
};
$("print").onclick=()=>{document.querySelectorAll("details").forEach(d=>d.open=true);window.print()};
// =====================================================
// Patient-controlled Health Link entry
// =====================================================

$("share").onclick = () => {

  if (!record?.live) {

    $("share-status").textContent =
      "Please sign in with SMART first.";

    return;

  }

  const exportButton =
    document.getElementById("openExport");

  if (!exportButton || exportButton.disabled) {

    $("share-status").textContent =
      "The selection interface is unavailable.";

    return;

  }

  // Direct the patient to the selection interface

  $("share-status").textContent =
    "Select and review the information you wish to share.";

  exportButton.click();

};
// =====================================================
// SMART login and session recovery
// =====================================================

const SMART_LOGIN_FLAG =
  "supplement-memory-smart-session";

const callback = new URLSearchParams(
  location.search
);

// Check whether this is an OAuth callback

const isCallback = [
  "code",
  "error",
  "state"
].some(key => callback.has(key));

// Check whether a previous SMART session exists

const hasPreviousSession =
  sessionStorage.getItem(SMART_LOGIN_FLAG) === "true";

// Start authorization callback or session recovery

if (isCallback || hasPreviousSession) {

  $("demo").disabled = true;

  $("notice").textContent = isCallback

    ? "Connecting to your sandbox record…"

    : "Restoring your previous SMART session…";

  (async () => {

    try {

      // Load SMART on FHIR client library

      if (!window.FHIR) {

        await loadScript(
          "https://cdn.jsdelivr.net/npm/fhirclient@3.0.1/bundle/fhir-client.js"
        );

      }

      // Complete authorization or restore the session

      const client = await FHIR.oauth2.ready();

      // Remove OAuth parameters from the address bar

      history.replaceState(
        null,
        "",
        location.pathname
      );

      // Retrieve patient information again

      await loadSummary(client);

      // Remember successful SMART login

      sessionStorage.setItem(
        SMART_LOGIN_FLAG,
        "true"
      );

      console.info(

        isCallback

          ? "SMART login successful."

          : "SMART session restored successfully."

      );

    } catch (error) {

      // Remove unsuccessful session marker

      sessionStorage.removeItem(
        SMART_LOGIN_FLAG
      );

      // Remove OAuth parameters

      history.replaceState(
        null,
        "",
        location.pathname
      );

      // Restore login interface

      $("demo").disabled = false;

      $("notice").textContent = isCallback

        ? "Sign-in or patient retrieval failed. Please sign in again."

        : "Your previous session could not be restored. Please sign in again.";

      console.warn(
        "SMART session initialization failed.",
        error?.name
      );

    }

  })();

}

// Read the same document that would be used for sharing. Render only plain text.
$("preview").onclick = () => {

  const bundle = ipsBundle(record);
  const report = $("report");

  const age = getPatientAge();
  const daily = review();
  const period = selectedPeriod();

  const medications = getMedicationNames();

  const interactions = checkInteractions(
    daily.totals,
    medications
  );

  report.replaceChildren();

  // 01 Patient Information

  report.append(
    element("h3", "01 / Patient Information")
  );

  const patientBox = element(
    "div", "", "summary-patient"
  );

  patientBox.append(
    element("strong", $("name").textContent),
    element("p", $("dob").textContent),
    element("p", "Age: " + (age ?? "Not recorded")),
    element(
      "p",
      "Age source: " +
      (age === null
        ? "Unavailable"
        : calculateAge(record.patient.birthDate) !== null
          ? "Calculated from birth date"
          : "Patient-reported")
    ),
    element(
      "p",
      $("gender").textContent.replace(/^\s*·\s*/, "")
    ),
    element("p", $("phone").textContent),
    element("p", $("address").textContent)
  );

  report.append(patientBox);

  // 02 Supplement Safety Review

  report.append(
    element("h3", "02 / Supplement Safety Review")
  );

  if (!daily.totals.length) {

    report.append(
      element("p", "No supplements entered.")
    );

  } else {

    const wrapper = element(
      "div", "", "summary-table-wrapper"
    );

    const table = document.createElement("table");

    table.className = "summary-table";

    const thead = document.createElement("thead");
    const header = document.createElement("tr");

    for (const title of [
      "Ingredient",
      "Daily intake",
      "Daily UL",
      "% of UL"
    ]) {

      const th = element("th", title);
      th.scope = "col";

      header.append(th);

    }

    thead.append(header);
    table.append(thead);

    const tbody = document.createElement("tbody");

    for (const item of daily.totals) {

      const standard = getApplicableStandard(item);

      const percentage = calculateULPercentage(item);

      const row = document.createElement("tr");

      row.append(
        element("td", item.ingredient),

        element(
          "td",
          item.amount.toLocaleString("en-US") +
          " " + item.unit
        ),

        element(
          "td",
          standard
            ? standard.upperLimit.toLocaleString("en-US")
              + " " + standard.unit
            : "Unavailable"
        ),

        element(
          "td",
          percentage !== null
            ? percentage + "%"
            : "Unavailable"
        )
      );

      if (
        standard &&
        item.amount > standard.upperLimit
      ) {

        row.classList.add("summary-over-limit");

        row.lastElementChild.append(
          document.createTextNode(" · Above UL")
        );

      } else if (
        standard &&
        item.amount === standard.upperLimit
      ) {

        row.classList.add("summary-at-limit");

        row.lastElementChild.append(
          document.createTextNode(" · At UL")
        );

      }

      tbody.append(row);

    }

    table.append(tbody);
    wrapper.append(table);
    report.append(wrapper);

    report.append(
      element(
        "p",
        "UL = Tolerable Upper Intake Level. " +
        "Only listed supplements are counted. " +
        "Food, beverages and medications are not included " +
        "in the calculated intake.",
        "summary-note"
      )
    );

    report.append(
      element(
        "p",
        "The magnesium UL applies to supplements " +
        "and medications only. A value below the UL " +
        "does not establish safety.",
        "summary-note"
      )
    );

  }

  // 03 Potential Interactions

  report.append(
    element(
      "h3",
      "03 / Potential Drug–Supplement Interactions"
    )
  );

  const medicationSection = record.sections[0];

  if (medicationSection?.available === false) {

    report.append(
      element(
        "p",
        "Prescription data unavailable. " +
        "Screening could not be completed."
      )
    );

  } else if (!medications.length) {

    report.append(
      element(
        "p",
        "No identifiable active prescription orders available."
      )
    );

  } else if (!daily.totals.length) {

    report.append(
      element("p", "No supplements entered.")
    );

  } else if (!interactions.length) {

    report.append(
      element(
        "p",
        "No matches found in the limited interaction rules."
      )
    );

  } else {

    for (const result of interactions) {

      const card = element(
        "div", "", "summary-interaction"
      );

      card.append(
        element(
          "strong",
          result.ingredient + " + " + result.medication
        ),

        element("p", result.drugClass),

        element("p", result.risk),

        element("strong", "Suggested action"),

        element("p", result.action)
      );

      if (result.url) {

        const link = document.createElement("a");

        link.href = result.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "View NIH reference";
        link.className = "reference-link";

        card.append(link);

      }

      report.append(card);

    }

  }

  if (medicationSection?.partial) {

    report.append(
      element(
        "p",
        "Only part of the prescription record was reviewed.",
        "summary-note"
      )
    );

  }

  report.append(
    element(
      "p",
      "Prescription orders do not confirm current use. " +
      "Confirm your medication and supplement list " +
      "with a pharmacist or healthcare professional.",
      "summary-note"
    )
  );

  // 04 Potential Adverse Effects

  report.append(
    element("h3", "04 / Potential Adverse Effects")
  );

  let effectCount = 0;

  for (const item of daily.totals) {

    const standard = getApplicableStandard(item);

    if (!standard?.adverseEffects?.length) {
      continue;
    }

    effectCount++;

    const details = document.createElement("details");

    details.className = "summary-details";

    details.append(
      element("summary", item.ingredient)
    );

    const list = document.createElement("ul");

    for (const effect of standard.adverseEffects) {

      list.append(
        element("li", effect)
      );

    }

    details.append(list);

    const link = document.createElement("a");

    link.href = standard.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "View NIH reference";
    link.className = "reference-link";

    details.append(link);

    report.append(details);

  }

  if (!effectCount) {

    report.append(
      element(
        "p",
        "No applicable adverse effect information available."
      )
    );

  }

  report.append(
    element(
      "p",
      "These are possible effects associated with excessive intake. " +
      "They are not symptoms reported by this patient.",
      "summary-note"
    )
  );

  // 05 Supplement Intake History

  report.append(
    element("h3", "05 / Supplement Intake History")
  );

  report.append(
    element(
      "strong",
      period.caption.replace(/\b1 days\b/g, "1 day")
    )
  );

  if (!period.totals.length) {

    report.append(
      element("p", "No entries in this period.")
    );

  }

  for (const item of period.totals) {

    report.append(
      element("p", item.label + " · " + item.sources)
    );

  }

  report.append(
    element(
      "p",
      "Projected totals are estimates. Logged totals " +
      "include recorded days only. Period totals are " +
      "not daily intake recommendations.",
      "summary-note"
    )
  );

  // 06 Clinical Records

  report.append(
    element("h3", "06 / Clinical Records")
  );

  const sections =
    bundle.entry[0].resource.section;

  for (const section of sections) {

    const details = document.createElement("details");

    details.className = "summary-details";

    details.append(
      element("summary", section.title)
    );

    const xml = new DOMParser().parseFromString(
      section.text.div,
      "application/xml"
    );

    if (xml.querySelector("parsererror")) {

      details.append(
        element("p", "Section could not be displayed.")
      );

    } else {

      for (const line of xml.querySelectorAll("p")) {

        details.append(
          element("p", line.textContent)
        );

      }

    }

    report.append(details);

  }

  // 07 Data Sources and Limitations

  report.append(
    element("h3", "07 / Data Sources & Limitations")
  );

  const sourceList = document.createElement("ul");

  const notes = [

    record.live
      ? "Clinical data retrieved from the SMART on FHIR Sandbox."
      : "Fictional offline patient record.",

    "Patient-reported supplement intake using example products.",

    "Nutrient references from NIH Office of Dietary Supplements.",

    "Clinical information may be incomplete or limited to the first page.",

    "Some observations may lack descriptive names or measurement units.",

    "Interaction screening covers selected medications and supplements only.",

    "This educational prototype does not provide a diagnosis or treatment recommendation."

  ];

  for (const note of notes) {

    sourceList.append(
      element("li", note)
    );

  }

  report.append(sourceList);

  $("sheet").showModal();

};
$("closeSheet").onclick = () => $("sheet").close();
if (location.protocol === "file:") {
  $("login").remove();
  $("notice").textContent = "Local file mode. For SMART sign-in, serve this folder on localhost as described in README.md.";
}

$("manual-age").addEventListener("input", function () {
  render();
});
