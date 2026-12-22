// Pruebas del planificador con los datos reales.  Uso: node scripts/probar_planificador.mjs [semanas]
// Se reparten entre varios procesos a la vez; «--parte i/n» ejecuta solo una porción.
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  prepararDatos, objetivos, semanaVacia, planificar as optimizar, evaluar, alternativas, cumple, colocarPedidos, planificarConPedidos, contieneProhibido, COCINAS, TOMAS,
} from "../app/planificador.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const datos = JSON.parse(readFileSync(join(RAIZ, "app", "datos.json"), "utf8"));
const D = prepararDatos(datos);
const obj = objetivos({ peso: 90, altura: 178, edad: 30, objetivo: 78 });
const SEMANAS = Number(process.argv[2] || 50);
const iParte = process.argv.indexOf("--parte");
if (iParte < 0) {
  const n = 24, cola = Array.from({ length: n }, (_, i) => i), codigos = [];
  const procesos = Math.max(1, Math.min(8, Math.floor(availableParallelism() * 0.67)));
  await Promise.all(Array.from({ length: procesos }, async () => {
    while (cola.length) {
      const i = cola.shift();
      codigos.push(await new Promise((si) => {
        const h = spawn(process.execPath, [fileURLToPath(import.meta.url), String(SEMANAS), "--parte", `${i}/${n}`]);
        let t = ""; h.stdout.on("data", (d) => t += d); h.stderr.on("data", (d) => t += d);
        h.on("close", (c) => { process.stdout.write(t); si(c); });
      }));
    }
  }));
  const mal = codigos.filter((c) => c !== 0).length;
  console.log(mal ? `\n${mal} de ${n} partes con fallos` : `\nTodo correcto (${n} partes)`);
  process.exit(mal ? 1 : 0);
}
const [PARTE, PARTES] = process.argv[iParte + 1].split("/").map(Number);
const toca = (n) => n % PARTES === PARTE;

let fallos = 0;
const fallo = (m) => { fallos++; console.log("  FALLO:", m); };
const inventarioCasa = {};
for (const i of Object.values(D.ing)) if (i.casa) inventarioCasa[i.id] = i.compras[0].g;

function comprobar(nombre, r, ctx, casa, margen = 0.1) {
  const ev = r.ev;
  if (ev.coste > ctx.presupuesto + 1e-9) fallo(`${nombre}: ${ev.coste.toFixed(2)} € > ${ctx.presupuesto} €`);
  if (ev.extra > (ctx.extra ?? Infinity) + 1e-9) fallo(`${nombre}: botes ${ev.extra.toFixed(2)} € > ${ctx.extra} €`);
  { const pr = r.plan.slots.filter((s) => s.receta && s.rac && ctx.D.recetas[s.receta].tipo === "principal").map((s) => s.receta); if (new Set(pr).size !== pr.length) fallo(`${nombre}: comida o cena repetida`); }
  if (ev.desperdicio > 0) fallo(`${nombre}: sobra comida perecedera ${JSON.stringify(ev.tirar)}`);
  r.plan.slots.forEach((s) => {
    if (s.rac === 0 && s.receta) fallo(`${nombre}: hay receta en una toma fuera de casa`);
    if (s.rac > 0 && !s.receta) fallo(`${nombre}: toma sin receta`);
    if (s.receta && (ctx.aj.vetadas || []).includes(s.receta)) fallo(`${nombre}: aparece una receta vetada`);
    if (s.receta && contieneProhibido(JSON.stringify(D.recetas[s.receta]))) fallo(`${nombre}: ingrediente prohibido`);
  });
  ev.dias.forEach((d, i) => {
    if (!d.tomas) return;
    const dev = (d.kcal - d.objetivo) / d.objetivo;
    if (Math.abs(dev) > margen) fallo(`${nombre}: día ${i + 1} con ${Math.round(d.kcal)} kcal frente a ${Math.round(d.objetivo)} (${(dev * 100).toFixed(0)} %)`);
  });
  // comprobación independiente de sobras: comprado + inventario - usado, por ingrediente perecedero
  const usado = {};
  r.plan.slots.forEach((s, k) => {
    if (!s.receta || !s.rac) return;
    for (const [id, g] of Object.entries(D.recetas[s.receta].ing)) usado[id] = (usado[id] || 0) + (g * s.rac) / 2 + (ev.ajustes[k]?.[id] || 0);
  });
  const comprado = {};
  for (const c of ev.compra) comprado[c.id] = (comprado[c.id] || 0) + c.n * c.g;
  for (const [id, g] of Object.entries(usado)) {
    const i = D.ing[id];
    if (!["fresco", "semana", "abierto"].includes(i.vida)) continue;
    const sobra = (comprado[id] || 0) + (ctx.inventario[id] || 0) - g;
    if (sobra > i.tol + 0.01) fallo(`${nombre}: sobran ${Math.round(sobra)} g de ${id}`);
    if (sobra < -0.01) fallo(`${nombre}: faltan ${Math.round(-sobra)} g de ${id}`);
  }
  return ev;
}

const presupuestos = [90, 100, 110];
const t0 = Date.now();
const costes = [];
let noLlega = 0;
for (let n = 0; n < SEMANAS; n++) {
  if (!toca(n)) continue;
  const presupuesto = presupuestos[n % 3];
  // variar los escenarios: cocinas, chino, fuera de casa, vetadas
  const cocinas = n % 4 === 0 ? COCINAS : COCINAS.filter((_, j) => (j + n) % 3 !== 0);
  const casa = {};
  for (let d = 0; d < 7; d++) {
    casa[d] = {};
    for (const t of TOMAS) casa[d][t] = 2;
  }
  if (n % 2) { casa[1].comida = 0; casa[4].cena = 1; }          // martes comemos fuera, viernes cena uno solo
  if (n % 5 === 0) for (const t of TOMAS) casa[5][t] = 0;      // sábado entero fuera
  const aj = { cocinas, chino: n % 3 !== 1, vetadas: n % 2 ? ["lentejas-estofadas", "des-porridge"] : [], dificultad: "media" };
  const ctx = { D, inventario: n % 4 === 3 ? {} : { ...inventarioCasa }, obj, presupuesto, extra: 15, aj };
  const t = Date.now();
  const r = optimizar(semanaVacia(casa), ctx, { semilla: 1000 + n });
  const ms = Date.now() - t;
  const nombre = `semana ${n + 1} (${presupuesto} €)`;
  if (!r.ok) {
    // no cabe: la app no enseña el plan, avisa del mínimo. Con todas las cocinas sí debe caber.
    console.log(`${nombre}: no llega; mínimo encontrado ${r.minimo.toFixed(2)} € (${cocinas.length} cocinas)`);
    noLlega++;
    if (cocinas.length === COCINAS.length) fallo(`${nombre}: no cabe ni con todas las cocinas`);
    if (r.minimo <= presupuesto && r.minimoExtra <= 15) fallo(`${nombre}: dice que no llega pero el mínimo cabe`);
    continue;
  }
  comprobar(nombre, r, ctx, casa);
  costes.push(r.ev.coste);
  const huecos = r.plan.slots.filter((s) => s.rac).length;
  console.log(`${nombre}: ${r.ev.coste.toFixed(2)} €, ${huecos} tomas, tiendas ${r.ev.tiendas.join("+")}, ${ms} ms${cumple(r.ev, ctx) ? "" : "  <- no cumple"}`);

  // el coste baja al comer fuera: mismo escenario con todo en casa
  if (n === 1) {
    const todo = optimizar(semanaVacia(), { ...ctx }, { semilla: 99 });
    console.log(`  con todo en casa: ${todo.ev.coste.toFixed(2)} € frente a ${r.ev.coste.toFixed(2)} € con tomas fuera`);
  }
  // cambiar un plato
  if (n === 2) {
    const k = r.plan.slots.findIndex((s) => s.toma === "comida" && s.rac);
    const alts = alternativas(r.plan, k, ctx);
    console.log(`  alternativas para ${r.plan.slots[k].receta}: ${alts.map((a) => a.id + (a.cambios.length ? `(+${a.cambios.length} cambio)` : "")).join(", ")}`);
    if (alts.length < 3) fallo("menos de 3 alternativas");
    for (const a of alts) comprobar("alternativa " + a.id, { ev: a.ev, plan: a.plan }, ctx);
  }
}
// cuatro semanas seguidas arrastrando el inventario y su edad
if (toca(23)) {
  let inventario = { ...inventarioCasa }, edad = {};
  const aj = { cocinas: COCINAS, chino: true, vetadas: [], dificultad: "media" };
  const hist = [];
  for (let w = 0; w < 5; w++) {
    // no repetir comidas ni cenas en el mes (3 semanas anteriores); si no cuadra, en tres semanas (2 anteriores)
    let r, ctx, ventana;
    let intento = 0;
    for (ventana of [3, 2, 2]) { // los mismos intentos que hace la app
      ctx = { D, inventario, edad, obj, presupuesto: 90, extra: 15, aj: { ...aj, recientes: hist.slice(-ventana).flat() } };
      r = optimizar(semanaVacia(), ctx, { semilla: 500 + w + 1000 * intento++ });
      if (r.ok) break;
    }
    if (!r.ok) { fallo(`cadena semana ${w + 1}: no cuadra ni sin repetir en tres semanas`); break; }
    comprobar(`cadena semana ${w + 1}`, r, ctx);
    const pr = r.plan.slots.filter((s) => s.receta && D.recetas[s.receta].tipo === "principal").map((s) => s.receta);
    const repetidas = pr.filter((id) => hist.slice(-ventana).flat().includes(id));
    if (repetidas.length) fallo(`cadena semana ${w + 1}: repite ${repetidas.join(", ")}`);
    console.log(`cadena semana ${w + 1}: ${r.ev.coste.toFixed(2)} €, sin repetir en ${ventana + 1} semanas, ${Object.keys(r.ev.sobrasInv).length} cosas en casa`);
    hist.push(pr); inventario = r.ev.sobrasInv; edad = r.ev.edadInv;
  }
}
// comer fuera abarata la semana: compara la semana más barata con todo en casa y con 6 comidas fuera
if (toca(22)) {
  const aj = { cocinas: COCINAS, chino: true };
  const casa = {};
  for (let d = 0; d < 7; d++) casa[d] = { desayuno: 2, comida: d < 5 ? 0 : 2, cena: 2, tentempie: 2 };
  casa[0].cena = 1;
  const barato = (c) => optimizar(semanaVacia(c), { D, inventario: { ...inventarioCasa }, obj, presupuesto: 1, aj }, { semilla: 8 });
  const todo = barato(undefined), fuera = barato(casa);
  console.log(`mínimo con todo en casa ${todo.minimo.toFixed(2)} €; con las comidas de diario fuera ${fuera.minimo.toFixed(2)} €`);
  if (!(fuera.minimo < todo.minimo * 0.9)) fallo("comer fuera no abarata la compra");
  if (fuera.ev.compra.length === 0) fallo("lista vacía");
}
// presupuesto imposible: no debe darse por bueno
if (toca(21)) {
  const ctx = { D, inventario: { ...inventarioCasa }, obj, presupuesto: 50, aj: { cocinas: COCINAS, chino: true } };
  const r = optimizar(semanaVacia(), ctx, { semilla: 3 });
  if (cumple(r.ev, ctx)) fallo("50 € no debería ser alcanzable");
  console.log(`presupuesto de 50 €: imposible, el mínimo encontrado es ${r.ev.coste.toFixed(2)} €`);
}
// platos pedidos en el recetario: entran todos, una vez, en su toma, y la semana sigue cumpliendo las reglas
for (let n = 0; n < 6; n++) {
  if (!toca(n + 14)) continue;
  const de = (t) => Object.values(D.recetas).filter((r) => r.tipo === t && !r.faltan.length).map((r) => r.id);
  const pr = de("principal"), des = de("desayuno"), ten = de("tentempie");
  const pedidos = [...Array.from({ length: 1 + n }, (_, j) => pr[(n * 37 + j * 29) % pr.length]), des[(n * 5) % des.length], ten[(n * 3) % ten.length]];
  const casa = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, { desayuno: 2, comida: d === 0 ? 0 : 2, cena: 2, tentempie: 2 }]));
  const ctx = { D, inventario: { ...inventarioCasa }, obj, presupuesto: 95, extra: 20, aj: { cocinas: COCINAS, chino: true } };
  const r = planificarConPedidos(semanaVacia(casa), pedidos, ctx, { semilla: 70 + n });
  if (!r.ok) { // muchos platos impuestos pueden no caber (la app ofrece planificar sin ellos); con pocos, sí deben
    const t = `pedidos ${n + 1}: no cuadra (mínimo ${r.minimo.toFixed(2)} €, botes ${r.minimoExtra.toFixed(2)} €)`;
    if (n < 4 || (r.minimo <= 95 && r.minimoExtra <= 20)) fallo(t); else console.log(t);
    continue;
  }
  comprobar(`pedidos ${n + 1}`, r, ctx, casa, 0.2); // con platos impuestos las calorías son orientativas (la app lo marca)
  const peor = Math.max(...r.ev.dias.map((d) => Math.abs(d.kcal / d.objetivo - 1)));
  for (const id of pedidos) if (!r.plan.slots.some((s) => s.receta === id && s.pedido && s.rac)) fallo(`pedidos ${n + 1}: falta ${id}`);
  console.log(`pedidos ${n + 1}: ${pedidos.length} platos elegidos, ${r.ev.coste.toFixed(2)} €, día que más se aleja en kcal ${(peor * 100).toFixed(0)} %`);
}
if (toca(4)) { // más pedidos que huecos: no se repiten ni se salen de la semana
  const pr = Object.values(D.recetas).filter((r) => r.tipo === "principal").slice(0, 20).map((r) => r.id);
  const p = colocarPedidos(semanaVacia(), pr, D).slots.filter((s) => s.pedido);
  if (p.length !== 14 || new Set(p.map((s) => s.receta)).size !== 14) fallo("pedidos de más: deberían entrar 14 distintos");
}
console.log(`\n${costes.length + noLlega} semanas en ${((Date.now() - t0) / 1000).toFixed(1)} s; no llegan ${noLlega}; coste medio ${(costes.reduce((a, b) => a + b, 0) / (costes.length || 1)).toFixed(2)} €`);
console.log(fallos ? `${fallos} fallos` : "Todo correcto");
process.exit(fallos ? 1 : 0);
