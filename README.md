# Document Studio

[Open Document Studio](https://abap-documents.github.io/app-document-studio/)

The browser workspace keeps favorites, recently opened tools and text block versions with an optional translation locally. Export a version as JSON or TXT. Only sample data belongs on Pages. Local review labels provide no authorization. The ABAP launcher links to hosted demos and optional installed apps on the same endpoint. Use hosted links in the browser demo.

## Install with abapGit

Install these dependencies first, then this repository and start `Z2UI5_CL_DOCUMENT_STUDIO` in abap2UI5.

- [abap2UI5](https://github.com/abap2UI5/abap2UI5/tree/24a7703b76542c03cdf1b88826843f39f2b34adf)
- [ui-toolkit](https://github.com/abap2UI5-addons/ui-toolkit/tree/c5ce28796af47fb71d4bfbec6ece95b40ee49ef9)

Run `npm ci && npm test` at the root. In `web` run `npm ci && npm run build`, `npx playwright install chromium` and `npm test`.

The build scripts, the webpack configuration and the browser entry of the page come from [`@abap-documents/tools`](https://github.com/abap-documents/.github/tree/main/tools/app), which both `package.json` files name by commit.

## Document tools

[Studio](https://abap-documents.github.io/app-document-studio/) · [Guides](https://abap-documents.github.io/docs/) · [Templates](https://github.com/abap-documents/templates)

The shared workflows check Standard ABAP 7.50 syntax, transpiled unit tests and Chromium. SAP runtime compatibility and physical output remain unverified.

### ABAP versions

The compatibility workflow checks Cloud syntax and rewrites a copy for Standard ABAP 7.02. Run `npm ci && npm run prepare:deps && npx adoc-app-compat` locally. Use the generated `702` branch with the corresponding [dependency revisions](.github/702.json) on older systems. Syntax checks do not verify SAP activation, UI5 runtime or platform-specific APIs.

`abaplint.jsonc` names every rule. The compatibility script reads it as plain JSON, so the reasons for the rules set to `false` are here: `object_naming`, `method_parameter_names` and `local_variable_names` ask for other names than this source uses, `line_break_multiple_parameters` breaks every `a( n = v = )` call of a view, and `prefer_raise_exception_new` needs ABAP 7.52.

[Open a project](https://abap-documents.github.io/app-document-studio/projects.html). Use synthetic data only. The project starts with synthetic invoice data. EUR and 19% VAT are editable defaults. Bank details, tax IDs and parts of the address remain fictional. The PDF is a summary. Output is for evaluation only.

Saving writes a revision to local storage shared by this Pages origin. Export JSON before clearing the browser. Transfers use session storage and expire for import after 60 seconds. A receiving editor consumes the entry once. A returned snapshot stays separate from the source values.

Search includes message text and saved line items.

Order messages refer to the first position for ITEM and QTY. AMOUNT refers to the order total. Dates, locations and tracking codes remain sample values. The gallery thumbnails use the catalog defaults. Select a message to preview project values.

## 0.3.0

Save processed editor snapshots alongside orders, open Word and PDF letters and optionally share reviewed revisions in a private installation.

Use Preview before returning. Snapshots retain the processed fields, not file uploads. Project inputs remain unchanged. Restore can reopen message content, chart values, label elements or Word business fields. Invoice review fields are informational. Use Invoice to regenerate from the order.

See the [team server](team/) for authenticated, multi-user revision storage and independent approval. GitHub Pages does not run this service. A local review label is independent of team approval.

## 0.4.0

Edit fractional quantities, VAT, units, dates and currency. Compare editor snapshots, apply brand JSON and download a checked project archive.

Open [Order projects](https://abap-documents.github.io/app-document-studio/projects.html). Use test data. Invoice and credit generate six formats. Commercial summaries omit invoice XML. Delivery and return produce one price-free PDF. Profile colors apply to SVG and HTML, the logo to HTML and the header and footer to priced PDFs. Use UTF-8 semicolon rows without quotes. Discount and freight apply to the first VAT group. Use the template and JSON inside the ZIP to reproduce a project. Reload order.json for editing. File uploads in individual editors remain separate. Draft recovery is local to the tab. Browser storage is shared with the hosted origin. Editor snapshots are separate from calculated source fields.

## From quotation to payment demand

Open projects.html?template=quotation-ready. Add a unit discount in the sixth column, then generate a ZIP. The first tax group receives the header adjustment. Net unit prices after discount flow into the ABAP sample. For a successor, enter a fresh identifier and select Save and continue. The predecessor stays in local history. A delivery fraction such as 1/2 scales quantities. Allocate header adjustments before splitting. Verify dates, terms, outstanding amounts and references manually. No stock or open-item ledger is maintained.

Use the appendix selector to include an editor snapshot as escaped text in HTML and as a separate file. Word correspondence uses the bundled template. The additional print form is `form-en.html`. Choose extracted copies for a byte comparison with the current generation. Use Print report to save as PDF. The manifest identifies a matching private team revision when available. It is unsigned and intended for local comparison. This demo retains sample master data and bank details. Use synthetic data only.

## 0.6 · Output and balances

Enter quantity breaks such as `0=0,10=5,25=8`. The largest qualifying threshold applies a percentage to the price after the unit discount, rounded to cents. Tiers are re-evaluated for each delivery. Use fixed prices if the original order price must stay in force. A remaining delivery consumes the quantities still available in this branch of the project. Separate branches do not share a posting ledger. Review header charges before splitting.

Receipts and applied credits reduce the payable balance and are passed together as already settled in the demo CII invoice. Confirm the correct accounting treatment before use. A credit balance blocks issuance. A settled balance blocks a reminder or demand.

The ZIP includes matching image-based PDF, DOCX and HTML proofs plus the original semantic documents. Design proofs are for visual review. Use the original text-based files for search and accessibility. Select exported files from any editor to preserve the source bytes under originals. Files are never executed by the importer, and remain outside team approval and local history. Only open trusted originals. The project keeps editable snapshots separately.

## Projects in 0.7

Export your existing projects before upgrading. Choose an order, set a fraction and create a delivery. The default split freezes discounted unit prices. Choose volume pricing before splitting to recalculate each shipment. To reconcile a series, invoice each delivery before creating the remaining delivery. Keep item order, currency and tax rates fixed. Allocate header adjustments before splitting. A final small rounding correction affects the payable amount. Verify tax treatment independently.

Use Save revision for local files and Open project ZIP for portability. The ZIP restores one project, its flow data, snapshots and original attachments. Earlier local revisions and team permissions are separate. Store only trusted samples. Hashes detect inconsistent files but do not authenticate the author. Delete local browser data after testing. The native folder contains a selectable, editable summary using standard Western fonts. Use the proof folder or proof files to review fixed appearance. Keep the primary invoice and XML as the business records.

## Studio 0.8

Choose an order and save its deliveries. Save and review flow imports the current chain once into a separate local ledger. Use distinct item names, positive values and locked prices. Check open deliveries there, then record partial or collective invoices, credits and payments. Reopening the same order retains its recorded stream. Subsequent project changes are not synchronized. Ledger entries are simulations and do not generate tax documents.

Use Design PDF, Word and HTML for the dynamic designer. Return the PDF to add a project attachment. Archive generated ZIP stores the exact package as a new browser revision. Approve it in Archive, queue a simulated output and confirm the receipt in Output Manager. Use fictional data only. Browser storage is shared across this origin. There are no authenticated roles or real deliveries.

Older project JSON files migrate on import. Check totals, reattach original files and export a fresh ZIP before discarding the old project. Keep the four two-decimal currencies in the project editor. Native summaries use embedded fallback fonts when needed. A rendering failure in the optional native summary leaves a warning file in the ZIP.
