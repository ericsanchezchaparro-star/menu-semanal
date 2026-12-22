// Servidor estático mínimo para probar la app en local: node scripts/servir.mjs [puerto]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const raiz = fileURLToPath(new URL("../app/", import.meta.url));
const tipos = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
const puerto = Number(process.argv[2]) || 8080;
createServer(async (req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (ruta.endsWith("/")) ruta += "index.html";
  const f = normalize(join(raiz, ruta));
  if (!f.startsWith(normalize(raiz))) { res.writeHead(403).end(); return; }
  try { const b = await readFile(f); res.writeHead(200, { "content-type": tipos[extname(f)] || "application/octet-stream", "cache-control": "no-cache" }).end(b); }
  catch { res.writeHead(404).end("No encontrado"); }
}).listen(puerto, "127.0.0.1", () => console.log(`http://127.0.0.1:${puerto}/`));
