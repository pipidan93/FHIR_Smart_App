"use strict";

const STORAGE_KEY =
  "supplement-memory-demo-logs-v1";


function saveHistory() {

  if (!record || record.live) {
    return false;
  }

  try {

    const history = Array.from(logs.entries())
      .map(([date, entries]) => [

        date,

        Array.from(entries.entries())

      ]);

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(history)
    );

    return true;

  } catch (error) {

    console.error("History save failed", error);

    return false;

  }

}


function loadHistory() {

  if (!record || record.live) {
    return;
  }

  try {

    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) return;

    const history = JSON.parse(raw);

    if (!Array.isArray(history)) return;

    for (const entry of history) {

      if (!Array.isArray(entry)) continue;

      const [date, entries] = entry;

      if (
        typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Array.isArray(entries)
      ) {
        continue;
      }

      const validEntries = entries.filter(pair => {

        if (!Array.isArray(pair)) return false;

        const [id, quantity] = pair;

        return (
          Number.isInteger(id) &&
          id >= 0 &&
          id < catalogue.length &&
          Number.isFinite(quantity) &&
          quantity > 0
        );

      });

      if (validEntries.length > 0) {

        logs.set(date, new Map(validEntries));

      }

    }

  } catch (error) {

    console.error("History loading failed", error);

  }

}


function persistHistory() {

  if (!record || record.live) return;

  if (!saveHistory()) {

    alert(
      "History could not be saved on this device."
    );

  }

}

// =====================================================
// SMART supplement session storage
// =====================================================

const SMART_PRODUCTS_KEY =
  "supplement-memory-smart-products-v1";

let smartProductContext = null;


// -----------------------------------------------------
// Initialize patient-specific supplement session
// -----------------------------------------------------

function initializeProductSession(client, patient) {

  smartProductContext = null;

  const patientId = patient?.id;

  const serverUrl = client?.state?.serverUrl;

  if (!patientId || !serverUrl) {

    clearProductSession();

    console.warn(
      "Product session unavailable: missing patient or server."
    );

    return false;

  }

  smartProductContext = {

    patientId: patientId,

    serverUrl: serverUrl,

    patient: patient,

    ready: false

  };

  return true;

}


// -----------------------------------------------------
// Save current supplement list
// -----------------------------------------------------

function saveProductSession() {

  if (
    !smartProductContext?.ready ||
    !record?.live ||
    record.patient !== smartProductContext.patient ||
    record.patient?.id !== smartProductContext.patientId
  ) {

    return false;

  }

  try {

    const data = {

      version: 1,

      patientId: smartProductContext.patientId,

      serverUrl: smartProductContext.serverUrl,

      products: Array.from(products.entries())

    };

    sessionStorage.setItem(

      SMART_PRODUCTS_KEY,

      JSON.stringify(data)

    );

    return true;

  } catch (error) {

    console.warn(
      "Supplement session could not be saved."
    );

    return false;

  }

}


// -----------------------------------------------------
// Restore supplement list
// -----------------------------------------------------

function restoreProductSession() {

  if (
    !smartProductContext ||
    !record?.live ||
    record.patient !== smartProductContext.patient ||
    record.patient?.id !== smartProductContext.patientId
  ) {

    return false;

  }

  products.clear();

  try {

    const raw = sessionStorage.getItem(
      SMART_PRODUCTS_KEY
    );

    if (!raw) {

      return false;

    }

    const data = JSON.parse(raw);

    // Verify patient and FHIR server

    if (
      data.version !== 1 ||
      data.patientId !== smartProductContext.patientId ||
      data.serverUrl !== smartProductContext.serverUrl
    ) {

      sessionStorage.removeItem(
        SMART_PRODUCTS_KEY
      );

      console.info(
        "Different patient or server. Previous list removed."
      );

      return false;

    }

    if (!Array.isArray(data.products)) {

      throw new Error("Invalid product list.");

    }

    // Validate stored entries before restoring

    const restored = new Map();

    for (const entry of data.products) {

      if (
        !Array.isArray(entry) ||
        entry.length !== 2
      ) {

        throw new Error("Invalid product entry.");

      }

      const [id, quantity] = entry;

      if (
        !Number.isSafeInteger(id) ||
        id < 0 ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        restored.has(id)
      ) {

        throw new Error("Invalid product data.");

      }

      restored.set(id, quantity);

    }

    for (const [id, quantity] of restored) {

      products.set(id, quantity);

    }

    console.info(

      "Supplement session restored successfully.",

      products.size,

      "products."

    );

    return true;

  } catch (error) {

    products.clear();

    try {

      sessionStorage.removeItem(
        SMART_PRODUCTS_KEY
      );

    } catch {}

    console.warn(
      "Invalid supplement session removed."
    );

    return false;

  } finally {

    smartProductContext.ready = true;

  }

}


// -----------------------------------------------------
// Clear supplement session
// -----------------------------------------------------

function clearProductSession() {

  smartProductContext = null;

  try {

    sessionStorage.removeItem(
      SMART_PRODUCTS_KEY
    );

  } catch (error) {

    console.warn(
      "Supplement session could not be cleared."
    );

  }

}