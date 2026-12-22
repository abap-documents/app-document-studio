/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable @typescript-eslint/no-var-requires */
const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const CopyPlugin = require("copy-webpack-plugin");
const TerserPlugin = require("terser-webpack-plugin");
const webpack = require("webpack");

module.exports = (env = {}) => ({
  entry: {
    "app": "./app/web.mjs",
  },

  devtool: false,
  experiments: {
    topLevelAwait: true
  },
  output: {
    path: path.join(__dirname, "build"),
    filename: "[name].[contenthash].js",
    globalObject: "self",
    clean: true,
  },
  resolve: {
    modules: ["node_modules", path.resolve(__dirname, "node_modules")],
    fallback: {
      "./open-abap-core/%23ui2%23cl_json.clas.mjs": false,

      "crypto": path.resolve(__dirname, "app/crypto-shim.mjs"),
      "path": require.resolve("path-browserify"),
      "buffer": require.resolve("buffer/"),
      "util/types": false,
      "util": require.resolve("web-encoding"),

      "zlib": path.resolve(__dirname, "app/zlib-shim.mjs"),
      "stream": false,
      "process": false,
      "http": false,
      "url": false,
      "fs": false,
      "tls": false,
      "https": false,
      "vm": false,
      "net": false,
    },
    extensions: [".mjs", ".js"],
  },
  optimization: {
    minimizer: [

      // Preserve names for ABAP runtime type information.
      new TerserPlugin({
        terserOptions: {
          keep_classnames: true,
          keep_fnames: true,
        },
      }),
    ],
  },
  module: {
    rules: [
    ],
    parser: {
      javascript: {

        dynamicImportMode: "eager",
      },
    },
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: "app/index.html",
      scriptLoading: "blocking",
    }),
    new CopyPlugin({
      patterns: [
        { from: './tools', to: './' },

        { from: '../.deps/abap2UI5/node_modules/sql.js/dist/sql-wasm-browser.wasm', to: "./" },

        { from: './app/css/style.css', to: "./css/style.css" },

      ],
    }),
    new webpack.ProvidePlugin({

      process: path.resolve(__dirname, "app/process-shim.js"),
      Buffer: ['buffer', 'Buffer'],
    }),

    new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 }),
  ],
});
