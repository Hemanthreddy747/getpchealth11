import { Buffer } from "node:buffer";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const routes = require("../../../server/p1/routes.js");
const { sendJson } = require("../../../server/p1/_helpers.js");

function readPath(url) {
  const pathname = (url || "/").split("?")[0].split("#")[0];
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

function readRouteName(url) {
  const segments = readPath(url).split("/").filter(Boolean);
  return segments.length > 0 ? segments[segments.length - 1] : "";
}

function normalizeHeaders(headers) {
  const out = {};
  for (const [key, value] of headers.entries()) {
    out[key.toLowerCase()] = value;
  }
  return out;
}

function buildQuery(url) {
  const out = {};
  try {
    const parsed = new URL(url);
    for (const [key, value] of parsed.searchParams.entries()) {
      out[key] = value;
    }
  } catch {}
  return out;
}

async function readBody(request) {
  const method = (request.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") return { body: undefined, rawBody: Buffer.alloc(0) };
  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  const buffer = Buffer.from(await request.arrayBuffer());
  if (buffer.length === 0) return { body: undefined, rawBody: buffer };
  if (contentType.includes("application/json")) {
    try {
      return { body: JSON.parse(buffer.toString("utf8")), rawBody: buffer };
    } catch {
      return { body: undefined, rawBody: buffer, jsonError: true };
    }
  }
  if (contentType.includes("application/x-www-form-urlencoded")) {
    const params = new URLSearchParams(buffer.toString("utf8"));
    const body = {};
    for (const [key, value] of params.entries()) body[key] = value;
    return { body, rawBody: buffer };
  }
  return { body: buffer.toString("utf8"), rawBody: buffer };
}

function createNodeResponse(resolve) {
  const headers = new Headers();
  let statusCode = 200;
  let done = false;
  const res = {
    statusCode,
    headersSent: false,
    setHeader(name, value) {
      headers.set(name, Array.isArray(value) ? value.join(", ") : String(value));
      return res;
    },
    getHeader(name) {
      return headers.get(name);
    },
    status(code) {
      statusCode = code;
      res.statusCode = code;
      return res;
    },
    json(body) {
      if (done) return res;
      done = true;
      res.headersSent = true;
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json; charset=utf-8");
      resolve(new Response(JSON.stringify(body), { status: statusCode, headers }));
      return res;
    },
    send(body) {
      if (done) return res;
      done = true;
      res.headersSent = true;
      if (typeof body === "string" || body instanceof Uint8Array) {
        resolve(new Response(body, { status: statusCode, headers }));
      } else {
        if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json; charset=utf-8");
        resolve(new Response(JSON.stringify(body), { status: statusCode, headers }));
      }
      return res;
    },
    end(body) {
      if (done) return res;
      done = true;
      res.headersSent = true;
      resolve(new Response(body ?? null, { status: statusCode, headers }));
      return res;
    },
  };
  return res;
}

function bridgeEnv(env) {
  if (!env) return;
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === "string") process.env[key] = value;
  }
}

export async function onRequest(context) {
  bridgeEnv(context.env);

  const { request } = context;
  const url = request.url;
  const routeName = readRouteName(url);
  const route = Object.prototype.hasOwnProperty.call(routes, routeName) ? routes[routeName] : null;

  if (!route) {
    return Response.json(
      { error: "Unknown API endpoint.", available: Object.keys(routes).sort() },
      { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const { body, rawBody, jsonError } = await readBody(request);
  if (jsonError) {
    return Response.json({ error: "Invalid JSON body." }, { status: 400, headers: { "Access-Control-Allow-Origin": "*" } });
  }

  const req = {
    method: request.method,
    url,
    headers: normalizeHeaders(request.headers),
    query: buildQuery(url),
    body,
    rawBody,
  };

  return await new Promise((resolve) => {
    const res = createNodeResponse(resolve);
    Promise.resolve(route(req, res))
      .then(() => {
        if (!res.headersSent) {
          sendJson(res, 500, { error: "Handler did not return a response." });
        }
      })
      .catch((error) => {
        if (!res.headersSent) {
          sendJson(res, 500, { error: error?.message || "Internal error." });
        }
      });
  });
}
