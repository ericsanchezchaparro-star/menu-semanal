// Busca en data/mercadona.json.  Uso: node scripts/buscar.mjs "zanahoria" "pechuga pollo" ...
// Cada término es un conjunto de palabras que deben aparecer todas en el nombre (sin tildes).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const { productos } = JSON.parse(readFileSync(join(RAIZ, "data", "mercadona.json"), "utf8"));
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

for (const termino of process.argv.slice(2)) {
  const palabras = norm(termino).split(/\s+/);
  const hits = productos.filter((p) => palabras.every((w) => norm(p.nombre + " " + p.seccion).includes(w)));
  console.log(`\n### ${termino} (${hits.length})`);
  for (const p of hits.slice(0, 12))
    console.log(`${p.id}\t${p.precio}€\t${p.tamano}${p.unidad_tamano || ""}${p.pieza ? " pieza" : ""}${p.pack ? " x" + p.pack : ""}\t${p.formato}\t${p.nombre} [${p.seccion}]`);
}
