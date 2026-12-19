import express, { Router } from "express";
import { createRequire } from "node:module";
import path from "node:path";
import { buildOpenApi } from "./openapi.ts";

const swaggerUiDir = path.dirname(
  createRequire(import.meta.url).resolve("swagger-ui-dist/package.json"),
);

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Antenatogram API</title>
<link rel="stylesheet" href="./assets/swagger-ui.css">
</head>
<body>
<div id="swagger-ui"></div>
<script src="./assets/swagger-ui-bundle.js"></script>
<script src="./init.js"></script>
</body>
</html>`;

const init = `window.ui = SwaggerUIBundle({
  url: "./openapi.json",
  dom_id: "#swagger-ui",
  deepLinking: true,
  persistAuthorization: false,
});`;

/** The API reference: the OpenAPI document, and Swagger UI to browse it. Served locally. */
export function docsRoutes() {
  const spec = buildOpenApi();
  const router = Router();
  router.use((_req, res, next) => {
    res.set({
      // Swagger UI needs inline styles; everything else stays same-origin.
      "Content-Security-Policy":
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
    });
    next();
  });
  router.get("/openapi.json", (_req, res) => res.json(spec));
  router.get("/init.js", (_req, res) => res.type("application/javascript").send(init));
  router.use("/assets", express.static(swaggerUiDir, { index: false }));
  router.get("/", (req, res) => {
    // Relative asset links need the trailing slash.
    if (!req.originalUrl.endsWith("/")) return res.redirect(301, `${req.originalUrl}/`);
    res.type("html").send(page);
  });
  return router;
}
