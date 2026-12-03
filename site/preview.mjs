// Serves site/www under /nosvg-app/ like GitHub Pages: node site/preview.mjs [port] (default 4317 or PORT).

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("./www", import.meta.url)));
const BASE = "/nosvg-app/";
const PORT = Number(process.argv[2] || process.env.PORT || 4317);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", "http://localhost");

  if (url.pathname === "/" || url.pathname === "/nosvg-app") {
    response.writeHead(302, { Location: BASE });
    response.end();
    return;
  }

  if (!url.pathname.startsWith(BASE)) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(`Not found. The site lives under ${BASE}`);
    return;
  }

  const relative = decodeURIComponent(url.pathname.slice(BASE.length)) || "index.html";
  const file = normalize(join(ROOT, relative.endsWith("/") ? `${relative}index.html` : relative));

  if (file !== ROOT && !file.startsWith(ROOT + sep)) {
    response.writeHead(403);
    response.end();
    return;
  }

  try {
    const info = await stat(file);

    if (!info.isFile()) {
      throw new Error("not a file");
    }

    response.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`NoSVG site preview: http://127.0.0.1:${PORT}${BASE}`);
});
