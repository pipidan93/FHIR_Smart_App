# Supplement Memory

**Dandan Zhang · University of Utah · HL7 Break the Code, Fall 2026**

Supplement Memory helps patients prepare for a visit by combining the supplements they report with information from their clinical record. A patient can see which products contribute to the same ingredient, review selected drug–supplement interactions, and choose what to share with a clinician.

**Educational prototype for synthetic data only.** Use fictional patients and products throughout. The app reads a SMART Health IT R4 sandbox. Creating a live Health Link sends an encrypted document to a third-party host.

## Launch instructions

**[Application home on GitHub Pages](https://pipidan93.github.io/FHIR_Smart_App/)** · [Source repository](https://github.com/pipidan93/FHIR_Smart_App)

Open the application using the GitHub Pages link above. The home page should display **Supplement Memory** and the **Sign in with SMART** button. No additional installation or configuration is required for the hosted demonstration.

1. Open the application home in a current desktop browser with internet access. Choose **Sign in with SMART**. This starts a **patient standalone** launch. The app supplies the sandbox, client ID, scopes and redirect URI. No separate EHR launcher or manual configuration is required.
2. Choose a fictional patient in the SMART Health IT R4 sandbox. Complete the simulated sign-in and approve access if prompted. Stay in the same tab through the redirect.
3. Look for **SMART R4 / SANDBOX VISIT**, the selected patient's details and the clinical record sections. Expand the prescription and allergy sections. Results vary by patient. **Explore fictional example** is a separate rehearsal mode that skips SMART authorization.
4. With an empty list, select **Load 3 example products**. Check the daily totals for vitamin D (3,800 IU), vitamin C (90 mg) and calcium (600 mg). Remove Calcium + D3 and check that vitamin D falls to 3,000 IU. Add it back at two tablets per day.
5. Choose **Preview visit summary → Customize & export**. Change the export mode or individual checkboxes. Use **Print / Save as PDF** for a local copy or **Preview FHIR Bundle** to inspect the selected document. See [Requirement 6](#requirement-6--kill-the-clipboard) for the optional remote handoff.
6. Close the previews and choose **End session** when finished. This clears the tab's session storage for the app origin. Any hosted link remains separate from the sign-in session.

### Run locally

Extract the project and open a terminal in the directory containing both `index.html` and `launch.html`. Start a static server using Python 3.

**Windows PowerShell**

```powershell
py -m http.server 8125 --bind 127.0.0.1
```

**macOS or Linux**

```bash
python3 -m http.server 8125 --bind 127.0.0.1
```

Open [the local home page](http://localhost:8125/index.html) and follow the same steps. Keep the server running until you finish. Press Ctrl+C to stop it. If localhost fails, start again at [127.0.0.1](http://127.0.0.1:8125/index.html) and keep the same hostname and port throughout sign-in. If authorization fails, check connectivity to the sandbox and CDN, then restart from the home page.

## Requirement 1 — Working app and clear purpose

A patient taking a multivitamin, vitamin D3 and a calcium combination product may overlook that all three contain vitamin D. Supplement Memory shows the contribution of each product and the combined daily amount. A patient can bring the resulting list to a visit without reconstructing it from memory.

The starter app provided SMART sign-in, a clinical summary and a Health Link workflow. This version adds a supplement catalogue, quantity editing, ingredient totals, age-based reference comparisons, selected interaction notices, intake history and a customizable report. Patients can preview the same selected content before printing or sharing it.

## Requirement 2 — FHIR data retrieval and use

In [app.js](app.js), `loadSummary(client)` reads the authorized patient ID from `client.patient.id`. It calls `client.patient.read()` and checks the resource type and ID before requesting five clinical resource types in parallel. Each search is relative to the sandbox FHIR base URL. In the table, `{id}` represents the patient selected during authorization.

| FHIR request | How the app uses the response |
|---|---|
| `GET Patient/{id}` | Displays available demographics and calculates age from birth date when possible. |
| `GET MedicationRequest?patient={id}&_count=20&status=active` | Displays orders and derives medication names for selected interaction checks. The screening step excludes orders marked `doNotPerform`. |
| `GET AllergyIntolerance?patient={id}&_count=20` | Shows available allergy descriptions and statuses. |
| `GET Condition?patient={id}&_count=20` | Summarizes recorded conditions. |
| `GET Observation?patient={id}&_count=20` | Displays supported measurements, units and dates. |
| `GET Immunization?patient={id}&_count=20` | Shows recorded vaccinations and available details. |

`search()` checks the returned resource type and the patient or subject reference. It keeps up to 20 matching records from the first response and flags signs of incomplete results. A reference that cannot be matched to the selected patient can cause an entry to be omitted. `clinicalLine()` formats the results. The app combines them with patient-entered products locally and makes no writes to the EHR.

## Requirement 3 — SMART workflow and settings

[launch.html](launch.html) starts authorization. [app.js](app.js) handles the return. Both use the SMART JavaScript client `fhirclient@3.0.1`.

| Component | Implementation |
|---|---|
| Launch type | Patient standalone. The user starts in the app. The sandbox supplies patient context during authorization. |
| FHIR server base URL (`iss`) | The app constructs `https://launch.smarthealthit.org/v/r4/sim/{encoded-options}/fhir` from its fixed simulation settings. The client uses the issuer to discover SMART authorization and token endpoints. |
| Client ID | `my_web_app` identifies this public sandbox client. It is visible in the source. A client secret would be confidential. An access token represents a specific authorization grant. |
| Scopes | The app requests patient context, identity and the six read permissions listed below. The server determines the granted scopes. |
| Redirect URI | `index.html` resolves relative to the launch page. For the project Pages URL this resolves to `https://pipidan93.github.io/FHIR_Smart_App/index.html`. A registered deployment must match the permitted return URL, including protocol, host, port and path. |
| Start authorization | `FHIR.oauth2.authorize()` prepares the request and redirects the browser to the authorization server. The SDK manages state and PKCE when supported. |
| Complete authorization | The browser returns with an authorization code and state. `FHIR.oauth2.ready()` processes the callback, exchanges the code for an access token when needed and returns an authorized client. The app removes callback parameters and calls `loadSummary()`. |

The SDK uses the access token for authorized FHIR requests. It can restore an existing session on refresh while the grant remains usable. The app's session flag tells it to attempt recovery. The flag alone grants no access.

### Requested scopes

| Scope | Purpose |
|---|---|
| `launch/patient` | Ask the sandbox to provide a patient context. |
| `openid` | Request OpenID Connect authentication information. |
| `fhirUser` | Request the signed-in user's FHIR identity. The app uses the authorized patient context to select the record. |
| `patient/Patient.read` | Read the selected patient's demographics. |
| `patient/MedicationRequest.read` | Read prescription orders. |
| `patient/AllergyIntolerance.read` | Read allergy and intolerance records. |
| `patient/Condition.read` | Read conditions. |
| `patient/Observation.read` | Read observations and results. |
| `patient/Immunization.read` | Read vaccination records. |

A server may grant fewer scopes than requested. A denied clinical request can make one section unavailable. If the app cannot verify the patient, it stops loading the record.

## Requirement 4 — Accurate and understandable information

The report distinguishes patient-reported supplements from prescription orders. An active order alone cannot establish current use. An empty allergy search means the query returned no records. A failed request means the information is unavailable. Neither result rules out allergies.

- **Daily totals** combine matching ingredients from the listed products. The comparison uses configured tolerable upper intake levels (ULs) when applicable. Food, beverages and medications are excluded. A value below a UL cannot establish safety.
- **Intake history** separates projections based on the current list from logged daily snapshots. A day without a log has unknown intake.
- **Potential interactions** depend on the names and orders available to the app and a limited set of rules. Potential adverse effects are educational information, separate from symptoms reported by the patient.

The relevant implementation is in [catalogue.js](catalogue.js), [references.js](references.js), [interactions.js](interactions.js) and [periods.js](periods.js).

## Requirement 5 — Responsible development

Use only synthetic sandbox records and fictional supplement entries. The prototype has no clinical validation and provides no diagnosis or individualized dosing recommendation. The first-page search limit, incomplete data and limited matching rules can all affect the result.

- **Credentials.** The public client uses no embedded client secret. The SDK handles authorization state in the browser. Keep passwords, tokens, authorization codes, management tokens, full sharing links and scannable live QR codes out of the repository, screenshots and recordings. Hide the address bar during redirects and recipient viewing.
- **Storage.** [storage.js](storage.js) uses session storage for the SMART supplement list and checks the patient and server before restoration. The fictional example can retain history in local storage. End session clears session storage for this origin and tab. It does not sign the user out of the identity provider or erase local demo history.
- **Sharing.** Review every selected section, including narrative text. Interaction notes may name a medication even when the prescription section is excluded. Omitting the name and birth date does not guarantee anonymity.
- **Development.** This project adapts starter code with AI assistance. Manual checks covered synthetic sign-in, ingredient totals, selection changes, local encryption and decryption, and recipient viewing. The legacy Node test harness does not yet cover the current browser workflow.

## Requirement 6 — Kill the Clipboard

A patient can prepare a supplement list once and share it alongside selected clinical information. A clinician can review the list on another device without asking the patient to rewrite every product and quantity. The clinician still needs to reconcile the list with the patient.

### Demonstrate the handoff

1. Sign in with a synthetic patient and load the three example products. Open **Preview visit summary → Customize & export → Supplement review**.
2. Check the four selected sections covering safety, potential interactions, supplements and prescriptions. The app adds a fifth section for data sources and limitations. Confirm the patient information and contact boxes are unchecked.
3. Choose **Preview FHIR Bundle** and expand **View FHIR JSON**. Review the fields and narrative. **Verify sharing content** checks the preview against its encoded bytes. **Confirm sharing (local test)** runs an encryption round trip without uploading the document.
4. For a live demonstration using synthetic data only, read the disclosure, check the acknowledgment, choose **Create Health Link** and confirm once. This performs an external upload. If remote sharing is disabled, local verification remains available.
5. Choose **Open recipient view** or scan the generated QR code on another device. Check that the recipient sees the selected supplement list and totals. In the tested supplement-only view the patient label appeared as **Unknown**. Clinical results vary with the selected record.
6. Choose **Clear displayed link** to remove the result from the screen. This action and **End session** do not revoke the hosted link. The prototype has no in-app revocation control. Host retention and expiration have not been verified.

### How the document travels

[export.js](export.js) collects the selection and shows a local preview. In [share.js](share.js), `buildSelectedFHIRBundle()` creates a FHIR R4 document Bundle with a Composition, Patient and Device. The Composition references the patient and software author. Its type uses LOINC `60591-5`. The external viewer displayed the narrative sections after this code was added. The document uses XHTML for clinical sections and has not been validated against the complete International Patient Summary profile.

Before upload, the app checks the reviewed document against the current selection and patient context. It encodes the reviewed JSON as UTF-8, generates a random 256-bit key and uses JOSE compact JWE with `dir` and `A256GCM`. It verifies the local decryption result, creates a link record at `api.vaxx.link` and uploads the encrypted file. The link carries the retrieval URL and decryption key. The recipient opens it through `viewer.tcpdev.org`, which retrieves and displays the document. Anyone with the complete link or QR code may access it.

Future work includes structured clinical entries, formal profile validation, broader test coverage and explicit link lifecycle controls.

## References

- [SMART App Launch](https://hl7.org/fhir/smart-app-launch/)
- [FHIR R4 documents](https://hl7.org/fhir/R4/documents.html)
- [SMART Health Links specification](https://hl7.org/fhir/uv/smart-health-cards-and-links/links-specification.html)
- [HL7 Break the Code, Fall 2026 credential requirements](https://confluence.hl7.org/spaces/HBC2C/pages/513541787/Week+12-13+Fall+2026+Credential+Requirements)
