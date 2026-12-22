// Adapted from app-pdf-form-editor and abap2UI5/browser-demo (MIT).

import {initializeABAP} from "../../.deps/abap2UI5/node/output/init.mjs";
import pins from "../pins.json";

if (!new URLSearchParams(window.location.search).has("app_start")) {
  const url = new URL(window.location.href);
  url.searchParams.set("app_start", pins.app);
  window.history.replaceState(null, "", url);
}

// Keep the backend and its transient SQLite database in this tab.
await initializeABAP().catch(error => {
  document.body.textContent = "Could not initialize ABAP: " + error.message;
  throw error;
});

// Serialize UI events against the same ABAP session.

let backendQueue = Promise.resolve();

function backendFetch(input, options = {}) {
  const run = backendQueue.then(() => backendRequest(input, options));
  backendQueue = run.catch(() => {});
  return run;
}

async function backendRequest(input, options) {
  const request = await readRequest(input, options);
  const url = request.url;
  let status = 200;
  let body = Buffer.alloc(0);
  const headers = new Map();

  const res = {
    append: (name, value) => {
      headers.set(String(name).toLowerCase(), String(value));
    },
    status: (code) => {
      status = Number(code);
      return res;
    },
    send: (data) => {
      body = Buffer.from(data);
    },
  };

  const req = {

    body: request.body,
    method: request.method,

    headers: request.headers,
    path: new URL(url, window.location.href).pathname,
    url,
  };

  await abap.Classes["CL_EXPRESS_ICF_SHIM"].run({req, res, class: "ZCL_SICF"});

  const hasBody = status !== 204 && status !== 205 && status !== 304;
  return new Response(hasBody ? body : null, {
    status,
    headers: Object.fromEntries(headers),
  });
}

async function readRequest(input, options) {
  if (isRequest(input)) {
    return {
      url: input.url,
      method: input.method,

      headers: Object.fromEntries(input.headers),

      body: Buffer.from(await input.arrayBuffer()),
    };
  }

  const headers = Object.fromEntries(new Headers(options.headers || {}));
  return {
    url: String(input),
    method: options.method || "GET",
    headers,
    body: Buffer.from(options.body || ""),
  };
}

function isRequest(input) {
  return typeof Request !== "undefined" && input instanceof Request;
}

const nativeFetch = globalThis.fetch.bind(globalThis);

const pagePath = (pathname) => pathname.replace(/\/+$/, "");

function backendTarget(href) {
  try {
    const target = new URL(href, window.location.href);
    return target.origin === window.location.origin
        && pagePath(target.pathname) === pagePath(window.location.pathname)
      ? target
      : null;
  } catch {
    return null;
  }
}

function isBackendUrl(input) {
  const href = isRequest(input) ? input.url
    : (typeof input === "string" || input instanceof URL) ? String(input)
    : null;
  return href !== null && backendTarget(href) !== null;
}

globalThis.fetch = (input, options) =>
  isBackendUrl(input) ? backendFetch(input, options) : nativeFetch(input, options);

function bundleTarget(value) {
  const query = value.indexOf("?z2ui5-bundle");
  if (query === -1) return null;
  if (value.startsWith("blob:")) return new URL(value.slice(query), window.location.href);
  return backendTarget(value);
}

const scriptSrc = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, "src");
Object.defineProperty(HTMLScriptElement.prototype, "src", {
  ...scriptSrc,
  set(value) {
    const target = bundleTarget(String(value));
    if (target === null) {
      scriptSrc.set.call(this, value);
      return;
    }
    backendFetch(target.href, {method: "GET"})
      .then((response) => {
        if (!response.ok) throw new Error("status " + response.status);
        return response.text();
      })
      .then((text) => {
        const blob = new Blob([text], {type: "text/javascript"});
        scriptSrc.set.call(this, URL.createObjectURL(blob));
      })
      .catch((error) => {
        console.error("abap2UI5: bundle " + target.search + " failed: " + (error?.message || error));
        this.dispatchEvent(new Event("error"));
      });
  },
});

try {
  console.log("abap2UI5: backend initialized, booting frontend");
  const response = await backendFetch(window.location.href, {method: "GET"});
  let html = await response.text();
  if (!response.ok) {
    throw new Error("backend GET failed with status " + response.status + ": " + html);
  }

  html = html.replace(/<meta http-equiv="Content-Security-Policy"[\s\S]*?\/>/i, "");

  html = html.replace(/<link[^>]*\brel="preload"[^>]*z2ui5-bundle[^>]*>/gi, "");

  const unloadShim =
    "<script>(function () {" +
    "var add = window.addEventListener.bind(window);" +
    "var remove = window.removeEventListener.bind(window);" +
    "window.addEventListener = function (type, listener, options) {" +
    "return add(type === 'unload' ? 'pagehide' : type, listener, options);" +
    "};" +
    "window.removeEventListener = function (type, listener, options) {" +
    "return remove(type === 'unload' ? 'pagehide' : type, listener, options);" +
    "};" +
    "})();</" + "script>";

  const BOOTSTRAP_TAG = /<script[^>]*\bid="sap-ui-bootstrap"[^>]*\bdata-sap-ui-/i;
  if (!BOOTSTRAP_TAG.test(html)) {

    throw new Error("web.mjs: no sap-ui-bootstrap script tag found in the backend HTML");
  }
  html = html.replace(BOOTSTRAP_TAG, unloadShim + "$&");

  const UI5_SRC = `https://sdk.openui5.org/${pins.ui5}/resources/sap-ui-core.js`;
  const BOOTSTRAP_OPEN_TAG = /<script[^>]*\bid="sap-ui-bootstrap"[^>]*\bdata-sap-ui-[^>]*>/i;
  let srcPinned = false;
  html = html.replace(BOOTSTRAP_OPEN_TAG, (tag) => tag.replace(/\bsrc="[^"]*"/i, () => {
    srcPinned = true;
    return `src="${UI5_SRC}"`;
  }));
  if (!srcPinned) {

    throw new Error("web.mjs: no src attribute on the sap-ui-bootstrap script tag to pin to UI5 " + pins.ui5);
  }

  if (document.readyState === "loading") {
    await new Promise((resolve) =>
      document.addEventListener("DOMContentLoaded", resolve, {once: true}));
  }

  document.open();
  document.write(html);
  document.close();
} catch (error) {
  console.error(error);
  document.body.textContent = "abap2UI5 boot failed: " + (error?.message || error);
}
