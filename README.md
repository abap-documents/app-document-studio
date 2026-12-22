# Document Studio

[Open Document Studio](https://abap-documents.github.io/app-document-studio/)

The browser workspace keeps favorites, recently opened tools and bilingual snapshots locally. Export a version as JSON or TXT. Only sample data belongs on Pages. Local review labels provide no authorization. The ABAP launcher links to hosted demos and optional installed apps on the same endpoint. Use hosted links in the browser demo.

## Install with abapGit

Install these dependencies first, then this repository and start `Z2UI5_CL_DOCUMENT_STUDIO` in abap2UI5.

- [abap2UI5](https://github.com/abap2UI5/abap2UI5/tree/24a7703b76542c03cdf1b88826843f39f2b34adf)
- [ui-toolkit](https://github.com/abap2UI5-addons/ui-toolkit/tree/c5ce28796af47fb71d4bfbec6ece95b40ee49ef9)

Run `npm ci && npm test` at the root. In `web` run `npm ci && npm run build`, `npx playwright install chromium` and `npm test`.

## Document tools

[Studio](https://abap-documents.github.io/app-document-studio/) · [Guides](https://abap-documents.github.io/docs/) · [Templates](https://github.com/abap-documents/templates)

The shared workflows check Standard ABAP 7.50 syntax, transpiled unit tests and Chromium. SAP runtime compatibility and physical output remain unverified.

### ABAP versions

The compatibility workflow checks Cloud syntax and rewrites a copy for Standard ABAP 7.02. Run `npm ci && npm run prepare:deps && node scripts/compat.mjs` locally. Use the generated `702` branch with the corresponding [dependency revisions](.github/702.json) on older systems. Syntax checks do not verify SAP activation, UI5 runtime or platform-specific APIs.
