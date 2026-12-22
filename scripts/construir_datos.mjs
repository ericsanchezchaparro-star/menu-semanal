// Valida ingredientes y recetas y genera app/datos.json (solo los productos que se usan).
// Uso: node scripts/construir_datos.mjs [--nutricion]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { prepararDatos, contieneProhibido, EQUIPO, COCINAS } from "../app/planificador.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (f) => JSON.parse(readFileSync(join(RAIZ, f), "utf8"));
const merc = leer("data/mercadona.json");
const chino = leer("data/chino.json");
const { ingredientes } = leer("data/ingredientes.json");
const { recetas } = leer("data/recetas.json");

const fotos = leer("data/fotos.json"); // { idReceta: { titulo, autor, lic, licUrl, pag } }

const errores = [], avisos = [];
const porId = Object.fromEntries(merc.productos.map((p) => [p.id, p]));
const productos = {};

const ids = new Set();
for (const i of ingredientes) {
  if (ids.has(i.id)) errores.push(`Ingrediente repetido: ${i.id}`);
  ids.add(i.id);
  if (contieneProhibido(i.id + " " + i.nombre)) errores.push(`Ingrediente prohibido: ${i.id}`);
  for (const o of i.opciones) {
    if (o.chino) {
      if (!chino.productos.some((c) => c.id === o.chino)) errores.push(`${i.id}: no existe ${o.chino} en chino.json`);
      continue;
    }
    const p = porId[o.p];
    if (!p) { avisos.push(`${i.id}: el producto ${o.p} ya no está en el catálogo`); continue; }
    if (contieneProhibido(p.nombre)) errores.push(`${i.id}: el producto "${p.nombre}" contiene un ingrediente prohibido`);
    const { id, ...resto } = p;
    productos[o.p] = resto;
  }
}

const datos = { productos, chino: chino.productos, ingredientes, recetas };
const D = prepararDatos(datos);

const rids = new Set();
for (const r of recetas) {
  if (rids.has(r.id)) errores.push(`Receta repetida: ${r.id}`);
  rids.add(r.id);
  const texto = [r.nombre, ...(r.pasos || []), r.nota || "", ...Object.keys(r.ing)].join(" ");
  const pr = contieneProhibido(texto);
  if (pr) errores.push(`${r.id}: contiene ${pr}`);
  if (!existsSync(join(RAIZ, "app", "fotos", r.id + ".webp"))) errores.push(`${r.id}: falta la foto`);
  if (!fotos[r.id]?.pag || !fotos[r.id]?.lic) errores.push(`${r.id}: falta el crédito de la foto`);
  if (!["facil", "media"].includes(r.dificultad)) errores.push(`${r.id}: dificultad "${r.dificultad}" no permitida`);
  if (!["principal", "desayuno", "tentempie"].includes(r.tipo)) errores.push(`${r.id}: tipo ${r.tipo}`);
  if (!COCINAS.includes(r.cocina)) errores.push(`${r.id}: cocina ${r.cocina} desconocida`);
  for (const e of r.equipo) if (!EQUIPO[e]) errores.push(`${r.id}: equipo ${e} no disponible`);
  for (const id of Object.keys(r.ing)) {
    if (!ids.has(id)) errores.push(`${r.id}: ingrediente ${id} no definido`);
    else if (!D.ing[id].compras.length) errores.push(`${r.id}: ${id} no tiene producto disponible`);
  }
}

if (process.argv.includes("--nutricion")) {
  const filas = Object.values(D.recetas).map((r) => ({
    tipo: r.tipo, id: r.id, kcal: Math.round(r.n.kcal), p: Math.round(r.n.p), g: Math.round(r.n.g), hc: Math.round(r.n.hc), fibra: Math.round(r.n.fibra),
  }));
  for (const t of ["principal", "desayuno", "tentempie"]) {
    console.log(`\n== ${t} (por ración)`);
    for (const f of filas.filter((f) => f.tipo === t).sort((a, b) => a.kcal - b.kcal))
      console.log(`${String(f.kcal).padStart(4)} kcal  P${String(f.p).padStart(3)}  G${String(f.g).padStart(3)}  HC${String(f.hc).padStart(4)}  F${String(f.fibra).padStart(3)}  ${f.id}`);
  }
}

for (const a of avisos) console.warn("AVISO:", a);
if (errores.length) {
  for (const e of errores) console.error("ERROR:", e);
  process.exit(1);
}
writeFileSync(join(RAIZ, "app", "datos.json"), JSON.stringify({ fecha: merc.fecha, almacen: merc.almacen, ...datos, fotos }));
const cuenta = (t) => recetas.filter((r) => r.tipo === t).length;
console.log(`OK: ${ingredientes.length} ingredientes, ${Object.keys(productos).length} productos, ${cuenta("principal")} principales, ${cuenta("desayuno")} desayunos, ${cuenta("tentempie")} tentempiés. Sin berenjena ni alcachofa.`);
