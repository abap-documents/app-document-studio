CLASS z2ui5_cl_document_studio DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    "! Address of an installed app on the same endpoint
    "!
    "! @parameter app    | name of the app class without the prefix z2ui5_cl_
    "! @parameter result | query string that starts the app
    CLASS-METHODS target IMPORTING app TYPE string RETURNING VALUE(result) TYPE string.
ENDCLASS.

CLASS z2ui5_cl_document_studio IMPLEMENTATION.
  METHOD target.
    result = |?app_start=z2ui5_cl_{ app }|.
  ENDMETHOD.

  METHOD z2ui5_if_app~main.
    DATA view TYPE REF TO z2ui5_cl_ui5_view_builder.
    view = z2ui5_cl_ui5_view_builder=>factory( )->ele( n = `View` ns = `mvc`
        )->a( n = `xmlns` v = `sap.m`
        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`
        )->a( n = `displayBlock` v = `true`
        )->a( n = `height` v = `100%` ).
    DATA box TYPE REF TO z2ui5_cl_ui5_view_builder.
    box = view->ele( `Page`
        )->a( n = `title` v = `Document Studio`
        )->a( n = `showNavButton` b = client->check_app_prev_stack( )
        )->a( n = `navButtonPress` v = client->_event_nav_app_leave( )
        )->ele( `VBox`
        )->a( n = `class` v = `sapUiContentPadding` ).

    box->tag( `Title` )->a( n = `text` v = `Document tools` ).
    DATA row0 TYPE REF TO z2ui5_cl_ui5_view_builder.
    row0 = box->ele( `HBox` )->a( n = `class` v = `sapUiSmallMarginTop` ).
    row0->tag( `Link` )->a( n = `text` v = `PDF forms` )->a( n = `href` v = `https://abap-documents.github.io/app-pdf-form-editor/` )->a( n = `target` v = `_blank` ).
    row0->tag( `Link` )->a( n = `text` v = `Open installed app` )->a( n = `class` v = `sapUiSmallMarginBegin` )->a( n = `href` v = target( `pdf_editor` ) ).
    DATA row1 TYPE REF TO z2ui5_cl_ui5_view_builder.
    row1 = box->ele( `HBox` )->a( n = `class` v = `sapUiSmallMarginTop` ).
    row1->tag( `Link` )->a( n = `text` v = `Word templates` )->a( n = `href` v = `https://abap-documents.github.io/app-docx-template-editor/` )->a( n = `target` v = `_blank` ).
    row1->tag( `Link` )->a( n = `text` v = `Open installed app` )->a( n = `class` v = `sapUiSmallMarginBegin` )->a( n = `href` v = target( `docx_editor` ) ).
    DATA row2 TYPE REF TO z2ui5_cl_ui5_view_builder.
    row2 = box->ele( `HBox` )->a( n = `class` v = `sapUiSmallMarginTop` ).
    row2->tag( `Link` )->a( n = `text` v = `E-invoices` )->a( n = `href` v = `https://abap-documents.github.io/app-einvoice-viewer/` )->a( n = `target` v = `_blank` ).
    row2->tag( `Link` )->a( n = `text` v = `Open installed app` )->a( n = `class` v = `sapUiSmallMarginBegin` )->a( n = `href` v = target( `einv_viewer` ) ).
    DATA row3 TYPE REF TO z2ui5_cl_ui5_view_builder.
    row3 = box->ele( `HBox` )->a( n = `class` v = `sapUiSmallMarginTop` ).
    row3->tag( `Link` )->a( n = `text` v = `Labels` )->a( n = `href` v = `https://abap-documents.github.io/app-label-editor/` )->a( n = `target` v = `_blank` ).
    row3->tag( `Link` )->a( n = `text` v = `Open installed app` )->a( n = `class` v = `sapUiSmallMarginBegin` )->a( n = `href` v = target( `label_editor` ) ).
    DATA row4 TYPE REF TO z2ui5_cl_ui5_view_builder.
    row4 = box->ele( `HBox` )->a( n = `class` v = `sapUiSmallMarginTop` ).
    row4->tag( `Link` )->a( n = `text` v = `Charts` )->a( n = `href` v = `https://abap-documents.github.io/app-chart-editor/` )->a( n = `target` v = `_blank` ).
    row4->tag( `Link` )->a( n = `text` v = `Open installed app` )->a( n = `class` v = `sapUiSmallMarginBegin` )->a( n = `href` v = target( `chart_editor` ) ).
    DATA row5 TYPE REF TO z2ui5_cl_ui5_view_builder.
    row5 = box->ele( `HBox` )->a( n = `class` v = `sapUiSmallMarginTop` ).
    row5->tag( `Link` )->a( n = `text` v = `Text blocks` )->a( n = `href` v = `https://abap-documents.github.io/app-textblock-editor/` )->a( n = `target` v = `_blank` ).
    row5->tag( `Link` )->a( n = `text` v = `Open installed app` )->a( n = `class` v = `sapUiSmallMarginBegin` )->a( n = `href` v = target( `text_editor` ) ).
    DATA row6 TYPE REF TO z2ui5_cl_ui5_view_builder.
    row6 = box->ele( `HBox` )->a( n = `class` v = `sapUiSmallMarginTop` ).
    row6->tag( `Link` )->a( n = `text` v = `HTML mail` )->a( n = `href` v = `https://abap-documents.github.io/app-textblock-editor/?frame=1` )->a( n = `target` v = `_blank` ).
    row6->tag( `Link` )->a( n = `text` v = `Open installed app` )->a( n = `class` v = `sapUiSmallMarginBegin` )->a( n = `href` v = |{ target( `text_editor` ) }&frame=1| ).
    box->tag( `Link` )->a( n = `text` v = `Browser workspace` )->a( n = `href` v = `https://abap-documents.github.io/app-document-studio/` )->a( n = `target` v = `_blank` ).
    client->view_display( view->stringify( ) ).
  ENDMETHOD.
ENDCLASS.
