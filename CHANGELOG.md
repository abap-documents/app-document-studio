# Changes

## 0.9.1

A full browser storage is named with what to do, on the project page and in the document flow. The status line showed "Failed to execute 'setItem' on 'Storage'", and the attached files of the revision that was not saved stayed in the browser for good.

A project with a large editor snapshot can be opened from its own JSON file and ZIP. Both are indented and were refused from 250 KB on, with "Choose JSON under 250 KB" and "Missing project manifest"; the limit is 1 MB.

The rounding of a final invoice is shown as rounding beside the totals and in the proof sheet. It was part of the VAT.

The document flow reads a ledger with numbers as line IDs, which was refused with "Wrong source line". A file that holds no stream and damaged saved streams are named, and the same file can be chosen twice in a row.

A text file in the Windows code page or in UTF-16 keeps its umlauts in the text block library.

Delete revision, Load and Duplicate use the revision that is selected. With the project page open in two tabs, a revision saved in one tab moved the entries of the other: Delete there removed the newly saved order instead of the selected one. The list now follows the other tab as well.

The project page works in a browser that blocks storage and with damaged data in it. Generate, Save and Export stayed disabled, although only saving needs the storage. Saved orders that cannot be read are named as that and are not overwritten; the start page no longer loses its library or its project list over a damaged entry.

A search for a template no longer changes the message of the order. Typing into the search field selected the first match, and clearing it the first template of all.

A link to the project page can name the document with `kind`, for example `projects.html?template=payment-reminder&kind=DUNNING`. The value was ignored, so a link to a payment demand opened a payment reminder, which has the same message. An unknown value is ignored.

Undo and Redo keep the attached files; the files were dropped with every step and missing in the next ZIP.

"Compare exported copies" finds the files that lie in a folder of the ZIP, such as `native/document.docx`, and `manifest.json`. They were always reported as "Changed or unknown".

A CSV file saved in the Windows code page, as Excel does by default, keeps its umlauts. The same CSV, JSON, design or ZIP file can be chosen twice in a row.

A CSV file from a spreadsheet with a decimal comma can be imported: `2,5` and `1.234,56` are read as numbers, quotes around a cell and empty last columns are dropped. Such files ended in "Check item 1".

Without a connection Generate says that the generator could not be loaded and works on the next try. The status line showed "Failed to fetch dynamically imported module".

The team server answers "503 Service Unavailable" when another process holds the database for longer than ten seconds; the request ended in an unhandled error.

The document history and the two navigation areas of the start page have names a screen reader can announce.

Built with abap-business-documents 0.7.1, templates 0.8.1, abap-layout 0.3.1, app-document-archive 0.2.1 and app-branding-editor 0.1.2.

## 0.9.0

English only. The German button of the order project page and its translation table are removed, and so is the German print form: a project ZIP holds `form-en.html` and no `form-de.html`, and the proof sheet has English captions. The print forms come from templates after its English-only change, where `form(order, theme)` takes no language. In the text block library the second text is an optional translation in any language instead of a required German text; its placeholders are compared with the English text when it is filled, and it exports as `translation.txt`. A version saved earlier keeps its second text.

A saved revision the page can no longer read no longer blocks the order on screen. Such a revision - for example one whose message is not in the catalog any more - made Generate, the follow-on documents and every field change fail with "Invalid order" while it was selected in the list. The comparison now says "Saved revision cannot be read" with the reason, and the revision can be deleted. `scripts/revisions.mjs` checks it.

The tools package is taken at the commit where `adoc-app-deps` stops when `package.json` and `web/package.json` name it at different commits.

A design file or company profile that holds no profile - a JSON file with `null`, for example - is reported as "Invalid brand profile". The status line showed "Cannot read properties of null (reading 'name')". The check comes with `profile.mjs` of app-branding-editor 0.1.1; the tools package is taken at the commit where the unit tests no longer run the copy of `src` a page build left in `.deps`.

An order with an item free of charge opens in the document flow. "Save and review flow" and the import of a ledger refused a line with the price 0 with "Invalid or excessive allocation". A rounding difference of the import goes to the last item that has a price.

Built with abap-business-documents 0.7.0, abap-layout 0.3.0 and app-document-archive 0.2.0: `&` and `<` in a name are right in the Word document, lines of the PDF break between words, and a line break shows in the HTML.

Studio opened with only part of its page after Compare, Archive or Output queue had been used: the list of recently opened tools expected a description on every card, and without one the text block library stayed without its versions and its buttons.

Duplicate keeps the original files attached to the revision. Load and Duplicate without a saved revision say "Select a saved revision". Unreadable saved projects on the start page are reported instead of leaving the list empty, and a CSV or design file that is too large is refused with the size allowed.

A ledger with an event without an ID is refused. The team server refuses NaN and Infinity in a project: it stored them and could not send the revision back. A number too large for a float, such as 1e999, is refused for the same reason.

Closing a file dialog without a choice leaves the order page as it is. It showed an error such as "Choose JSON under 250 KB".

abaplint 2.120.154 with every rule that fits the source.

A reminder and a payment demand carry the payment reference of their invoice; the ABAP example of the ZIP named their own number.

## 0.8.2

HTML opens the Text Block Editor with its email frame: app-html-editor is part of app-textblock-editor from its 0.6.0. The project keeps its HTML snapshot next to the Text snapshot, and a returned file is still named message.html. The link for an installed system is `?app_start=z2ui5_cl_text_editor&frame=1`.

## 0.8.1

Follow the consolidated libraries: abap-business-documents now brings the brand, check, flow and layout classes itself, so the build no longer fetches abap-branding, abap-templates, abap-document-checks and abap-document-flow. The allocation engine `flow.mjs` and its test live in `web/flow/`. The Output Manager links point to its new address in app-document-archive.

## 0.8.0

Add saved project shortcuts, company profiles, a branching allocation ledger, international summaries, designer return and archive handoff.

## 0.7.0

Carry agreed unit prices and separate order references. Reconcile partial invoices and restore binary packages. Add editable and selectable layout exports.

## 0.6.1

Receive the native rendered file directly from the six linked editors, verify the expected file type and include its bytes under originals. Save the ZIP before leaving the project page.

## 0.6.0

Keep native editor exports in the project ZIP, reconcile volume discounts and receipts, create residual deliveries, and export a consistent branded proof across formats.

## 0.5.0

Link orders, split quantities, apply unit discounts, fill Word letters and include a selected editor appendix. Export German and English print forms with a versioned checksum manifest.

## 0.4.1

Open PDF previews on request to avoid automatic downloads in browsers without a viewer. Warn about unsaved edits and show differences in long snapshots.

## 0.4.0

Edit fractional quantities, VAT, units, dates and currency. Compare editor snapshots, apply brand JSON and download a checked project archive.

## 0.3.0

Save processed editor snapshots alongside orders, open Word and PDF letters and optionally share reviewed revisions in a private installation.

## 0.2.2

Use the first order position for both the item and quantity in the correspondence editor. Fix the sample quantity leaking into a saved project preview.

## 0.2.1

Browse message previews, search entire saved orders and switch the project form between German and English.

## 0.2.0

Add versioned local projects, 30 correspondence templates, six outputs from transpiled ABAP and temporary editor transfers.
