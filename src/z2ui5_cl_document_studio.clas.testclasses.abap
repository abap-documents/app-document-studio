CLASS ltcl_app DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    METHODS target FOR TESTING.
ENDCLASS.
CLASS ltcl_app IMPLEMENTATION.
  METHOD target.
    cl_abap_unit_assert=>assert_equals( act = z2ui5_cl_document_studio=>target( `pdf_editor` ) exp = `?app_start=z2ui5_cl_pdf_editor` ).
  ENDMETHOD.
ENDCLASS.
