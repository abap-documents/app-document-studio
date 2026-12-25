// The configuration the document apps share; here is only what this app adds.
module.exports = require("@abap-documents/tools/tools/app/webpack.cjs")(__dirname, {
  copy: [
    { from: "./tools", to: "./" },
  ],
  navigation: false,
});
