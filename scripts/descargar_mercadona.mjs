// Descarga el catálogo de Mercadona con su API pública y lo guarda en data/mercadona.json.
// Uso:  node scripts/descargar_mercadona.mjs [almacen]      (por defecto mad1)
//
// Los ingredientes de data/ingredientes.json apuntan al id del producto, así que volver a
// ejecutar este script solo actualiza precios y formatos.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const SALIDA = join(RAIZ, "data", "mercadona.json");
const BASE = "https://tienda.mercadona.es/api";
const almacen = process.argv[2] || "mad1";
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function pedir(url) {
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" } });
      if (r.ok) return await r.json();
      throw new Error(`HTTP ${r.status}`);
    } catch (e) {
      console.error(`  fallo en ${url}: ${e.message}; reintento`);
      await dormir(1000 * 2 ** i);
    }
  }
  throw new Error(`No se pudo descargar ${url}`);
}

function producto(p, pasillo, seccion) {
  const pi = p.price_instructions || {};
  return {
    id: String(p.id),
    nombre: (p.display_name || "").trim(),
    formato: (p.packaging || "").trim(),
    precio: Number(pi.unit_price) || 0,          // lo que cuesta una unidad de compra (envase o pieza)
    precio_ref: Number(pi.reference_price) || 0, // €/kg, €/L o €/ud
    ref: pi.reference_format || null,
    tamano: pi.unit_size ?? null,                // kg o L por unidad de compra
    unidad_tamano: pi.size_format || null,
    pieza: !!pi.approx_size,                     // pieza de peso aproximado (fruta, verdura suelta)
    pack: pi.total_units || null,                // unidades dentro del envase (huevos, yogures...)
    pasillo,
    seccion,
  };
}

function recorrer(nodo, pasillo, seccion, salida) {
  for (const p of nodo.products || []) salida.push(producto(p, pasillo, seccion));
  for (const sub of nodo.categories || []) recorrer(sub, pasillo, sub.name || seccion, salida);
}

const arbol = await pedir(`${BASE}/categories/?lang=es&wh=${almacen}`);
const todos = new Map();
for (const grupo of arbol.results) {
  for (const cat of grupo.categories) {
    process.stdout.write(`${grupo.name} / ${cat.name}\n`);
    const datos = await pedir(`${BASE}/categories/${cat.id}/?lang=es&wh=${almacen}`);
    const lista = [];
    recorrer(datos, grupo.name, cat.name, lista);
    for (const p of lista) todos.set(p.id, p);
    await dormir(400);
  }
}

mkdirSync(dirname(SALIDA), { recursive: true });
const productos = [...todos.values()].sort((a, b) => (a.pasillo + a.nombre).localeCompare(b.pasillo + b.nombre, "es"));
writeFileSync(SALIDA, JSON.stringify({ almacen, fecha: new Date().toISOString().slice(0, 10), productos }, null, 1));
console.log(`${productos.length} productos guardados en ${SALIDA}`);
