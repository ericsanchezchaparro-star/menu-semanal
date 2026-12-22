import {
  prepararDatos, evaluar, objetivos, semanaVacia, TOMAS, NOMBRE_TOMA, DIAS, COCINAS, EQUIPO, PERECEDERO, TIPO_DE_TOMA,
} from "./planificador.js";

// ---------------------------------------------------------------------------------------------
// Estado

const CLAVE = "menu-semanal:v1";
const $ = (s, r = document) => r.querySelector(s);
const vista = $("#vista");
const hoja = $("#hoja");

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const num = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const icono = (n) => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;

function casaCompleta() {
  const c = {};
  for (let d = 0; d < 7; d++) { c[d] = {}; for (const t of TOMAS) c[d][t] = 2; }
  return c;
}
const copia = (o) => JSON.parse(JSON.stringify(o));

let datos, D, estado;
let fallo = null; // { minimo, presupuesto } cuando el presupuesto no alcanza

function porDefecto() {
  return {
    perfil: { peso: 90, altura: 178, edad: 30, actividad: 1.375, objetivo: 78 },
    aj: { presupuesto: 90, extra: 15, cocinas: [...COCINAS], conocidas: [...COCINAS], chino: true, dificultad: "media", vetadas: [] },
    preciosChino: {},
    patron: casaCompleta(),
    inventario: null, // lo que hay en casa antes de la primera semana; después cada semana lleva el suyo
    edad: {},
    // [{ inicio, casa, ventana, slots, inventario, edad, manual, checks }], ordenadas por fecha.
    // inventario = lo que hay en casa al empezar esa semana; manual = correcciones hechas a mano.
    semanas: [],
    ver: { semana: null, compra: null }, // semana elegida en el menú y en la compra (van por separado)
    pedidos: [], // platos del recetario para el próximo menú
    historial: [], // [{ inicio, principales: [ids] }] de semanas que ya no se guardan enteras
  };
}

function cargar() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE));
    if (g) {
      const est = { ...porDefecto(), ...g, perfil: { ...porDefecto().perfil, ...g.perfil }, aj: { ...porDefecto().aj, ...g.aj } };
      // tipos de cocina nuevos (p. ej. al separar «asiática» o añadir «griega») entran activados
      const conocidas = g.aj?.conocidas || ["española", "mediterránea", "italiana", "mexicana", "sudamericana", "asiática", "india", "oriente medio"];
      est.aj.cocinas = [...new Set([...est.aj.cocinas.filter((c) => COCINAS.includes(c)), ...COCINAS.filter((c) => !conocidas.includes(c))])];
      if (!est.aj.cocinas.length) est.aj.cocinas = [...COCINAS];
      est.aj.conocidas = [...COCINAS];
      return migrarSemanas(est, g);
    }
  } catch { /* estado dañado: se empieza de cero */ }
  return porDefecto();
}
/** Versiones anteriores guardaban una sola semana: pasa a ser la primera de la lista, con su compra marcada. */
function migrarSemanas(est, g) {
  if (g.semana && !g.semanas) {
    est.semanas = [{ ...g.semana, inventario: g.inventario || {}, edad: g.edad || {}, manual: {}, checks: g.checks?.[g.semana.inicio] || {} }];
  }
  delete est.semana; delete est.checks;
  return est;
}
const guardar = () => localStorage.setItem(CLAVE, JSON.stringify(estado));

function inventarioInicial() {
  const inv = {};
  for (const i of Object.values(D.ing)) if (i.casa && i.compras.length) inv[i.id] = i.compras[0].g;
  return inv;
}

// ---------------------------------------------------------------------------------------------
// Semanas: cada una guarda su menú, su compra marcada y lo que había en casa al empezarla

const SEMANAS_GUARDADAS = 8;
const lunesDeHoy = () => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };

/** La semana en curso; si no está planificada, la siguiente que haya, y si no, la última. */
function semanaPorDefecto() {
  const hoy = lunesDeHoy();
  return estado.semanas.find((s) => s.inicio >= hoy) || estado.semanas.at(-1) || null;
}
/** Semana elegida en una pantalla ("semana" o "compra"). */
function sem(donde = "semana") {
  return estado.semanas.find((s) => s.inicio === estado.ver[donde]) || semanaPorDefecto();
}
const casaCambiada = (s) => !!s && s.slots.some((x) => s.casa[x.dia][x.toma] !== x.rac);
const inicioSiguiente = () => {
  const ultima = estado.semanas.at(-1);
  if (!ultima) return lunes();
  const sig = fechaDia(ultima.inicio, 7).toISOString().slice(0, 10);
  return sig > lunes() ? sig : lunes();
};

/** Lo que sobra de una semana cambia si se toca su menú: se pasa a las semanas ya planificadas detrás. */
function propagar(s) {
  for (let i = estado.semanas.indexOf(s) + 1; i > 0 && i < estado.semanas.length; i++) {
    const ev = evSemana(estado.semanas[i - 1]), w = estado.semanas[i];
    w.inventario = { ...ev.sobrasInv }; w.edad = { ...ev.edadInv };
    for (const [id, g] of Object.entries(w.manual || {})) {
      if (g > 0) w.inventario[id] = g; else delete w.inventario[id];
      delete w.edad[id];
    }
  }
}
function corregirInventario(id, g) {
  const s = sem(), donde = s || estado;
  if (g > 0) donde.inventario[id] = g; else delete donde.inventario[id];
  delete donde.edad[id];
  if (s) { (s.manual ||= {})[id] = g; propagar(s); }
  guardar();
}

function ctx(s = sem()) {
  const casa = s || estado;
  return {
    D, inventario: casa.inventario || {}, edad: casa.edad || {}, obj: objetivos(estado.perfil),
    presupuesto: Number(estado.aj.presupuesto) || 0, extra: Number(estado.aj.extra ?? 15), aj: estado.aj,
  };
}
function ctxTrabajador(s) {
  const { D: _, ...resto } = ctx(s);
  const rec = s ? platosRecientes(s.inicio, s.ventana ?? 0) : [];
  return { ...resto, aj: { ...resto.aj, recientes: rec }, preciosChino: estado.preciosChino };
}

// Comidas y cenas de las `ventana` semanas de antes o de después de `inicio` (3 = no repetir en el mes; 2 = en tres semanas)
function platosRecientes(inicio, ventana) {
  if (!ventana) return [];
  const dia = (n) => fechaDia(inicio, 7 * n).toISOString().slice(0, 10);
  const todas = [...(estado.historial || []), ...estado.semanas.map((s) => ({ inicio: s.inicio, principales: principalesDe(s) }))];
  return [...new Set(todas.filter((h) => h.inicio !== inicio && h.inicio >= dia(-ventana) && h.inicio <= dia(ventana)).flatMap((h) => h.principales))];
}
const principalesDe = (semana) => semana.slots.filter((x) => x.receta && x.rac && D.recetas[x.receta]?.tipo === "principal").map((x) => x.receta);
const TEXTO_VENTANA = { 3: "sin repetir comidas ni cenas del último mes", 2: "sin repetir comidas ni cenas de las últimas tres semanas", 0: "repite algún plato de semanas anteriores" };

const evCache = new Map(); // inicio -> { clave, ev }
function evSemana(s = sem()) {
  if (!s) return null;
  const clave = JSON.stringify([s.slots, s.inventario, s.edad, estado.preciosChino]);
  const c = evCache.get(s.inicio);
  if (c?.clave === clave) return c.ev;
  const ev = evaluar({ slots: s.slots }, ctx(s));
  evCache.set(s.inicio, { clave, ev });
  return ev;
}

// ---------------------------------------------------------------------------------------------
// Trabajador

const trabajador = new Worker("trabajador.js", { type: "module" });
let siguiente = 1;
const pendientes = new Map();
trabajador.onmessage = (m) => {
  const p = pendientes.get(m.data.id);
  if (!p) return;
  if ("progreso" in m.data) { p.progreso?.(m.data.progreso); return; }
  pendientes.delete(m.data.id);
  m.data.error ? p.no(new Error(m.data.error)) : p.si(m.data.res);
};
function pedir(msg, progreso) {
  return new Promise((si, no) => {
    const id = siguiente++;
    pendientes.set(id, { si, no, progreso });
    trabajador.postMessage({ id, ...msg });
  });
}

// ---------------------------------------------------------------------------------------------
// Utilidades de presentación

const LIQUIDOS = new Set(["aceite", "aceite_sesamo", "leche", "salsa_soja", "salsa_teriyaki", "vinagre", "limon_zumo", "salsa_pescado", "mirin", "vinagre_arroz", "preparado_coco"]);

function cantidad(id, g) {
  const i = D.ing[id];
  if (id === "sal" || id === "pimienta") return "al gusto";
  if (id === "aceite" || id === "aceite_sesamo") {
    const c = g / 10;
    if (c <= 4.5) return `${fmtFrac(c)} ${c > 1 ? "cucharadas" : "cucharada"}`;
  }
  if (i.grupo === "condimento" && !i.ud && g <= 6) {
    const c = g / 2.5;
    return c < 0.4 ? "una pizca" : `${fmtFrac(c)} ${c > 1 ? "cucharaditas" : "cucharadita"}`;
  }
  const u = LIQUIDOS.has(id) ? "ml" : "g";
  if (i.ud) {
    const n = g / i.ud.g;
    const r = Math.round(n * 2) / 2;
    if (r > 0 && Math.abs(n - r) / n < 0.12) return `${fmtFrac(r)} ${r > 1 ? i.ud.pl : i.ud.s}`;
  }
  return `${num.format(redondeo(g))} ${u}`;
}
const redondeo = (g) => (g >= 100 ? Math.round(g / 5) * 5 : Math.round(g));
function fmtFrac(n) {
  const ent = Math.floor(n), f = n - ent;
  const fr = f >= 0.875 ? 1 : f >= 0.625 ? "¾" : f >= 0.375 ? "½" : f >= 0.125 ? "¼" : 0;
  if (fr === 1) return String(ent + 1);
  if (!fr) return String(Math.max(ent, 0) || "¼");
  return ent ? `${ent} ${fr}` : fr;
}
const gramos = (id, g) => `${num.format(redondeo(g))} ${LIQUIDOS.has(id) ? "ml" : "g"}`;

function lunes(fecha = new Date()) {
  const d = new Date(fecha); d.setHours(12, 0, 0, 0);
  const dia = (d.getDay() + 6) % 7; // 0 = lunes
  d.setDate(d.getDate() - dia + (dia >= 4 ? 7 : 0)); // de viernes a domingo se planifica la semana que viene
  return d.toISOString().slice(0, 10);
}
function fechaDia(inicio, n) { const d = new Date(inicio + "T12:00:00"); d.setDate(d.getDate() + n); return d; }
function rangoSemana(inicio) {
  const a = fechaDia(inicio, 0), b = fechaDia(inicio, 6);
  const mes = (d) => d.toLocaleDateString("es-ES", { month: "long" });
  return a.getMonth() === b.getMonth()
    ? `Del ${a.getDate()} al ${b.getDate()} de ${mes(b)}`
    : `Del ${a.getDate()} de ${mes(a)} al ${b.getDate()} de ${mes(b)}`;
}
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function rangoCorto(inicio) {
  const a = fechaDia(inicio, 0), b = fechaDia(inicio, 6);
  const mes = (d) => d.toLocaleDateString("es-ES", { month: "short" }).replace(".", "");
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${mes(b)}` : `${a.getDate()} ${mes(a)} – ${b.getDate()} ${mes(b)}`;
}
function cuando(inicio) {
  const n = Math.round((fechaDia(inicio, 0) - fechaDia(lunesDeHoy(), 0)) / 6048e5);
  return n === 0 ? "Esta semana" : n === 1 ? "La próxima" : n === -1 ? "La pasada" : n > 0 ? `En ${n} semanas` : `Hace ${-n} semanas`;
}
/** Selector de semana de la cabecera; solo aparece cuando hay más de una guardada. */
function selectorSemanas(donde) {
  if (estado.semanas.length < 2) return "";
  const actual = sem(donde).inicio;
  return `<div class="semanas" role="group" aria-label="Elegir semana">${estado.semanas.map((s) =>
    `<button data-ver="${s.inicio}" data-donde="${donde}" aria-pressed="${s.inicio === actual}"><small>${cuando(s.inicio)}</small>${rangoCorto(s.inicio)}</button>`).join("")}</div>`;
}
// Foto real de un plato igual o parecido; los créditos están en datos.fotos
const foto = (r, clase = "foto", carga = "lazy") => `<img class="${clase}" src="fotos/${r.id}.webp" alt="" width="480" height="360" loading="${carga}" decoding="async">`;
const nombreHueco = (s) => `${NOMBRE_TOMA[s.toma].toLowerCase()} del ${DIAS[s.dia].toLowerCase()}`;

function avisar(texto) {
  const a = $("#aviso");
  a.textContent = texto;
  a.classList.add("visible");
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => a.classList.remove("visible"), 3200);
}

function cargando(titulo, texto) {
  const capa = document.createElement("div");
  capa.className = "cargando";
  capa.innerHTML = `<div class="caja-carga" role="status"><span class="cifra">${e(titulo)}</span><p>${e(texto)}</p><div class="barra"><i></i></div></div>`;
  document.body.append(capa);
  return { avance: (p) => { capa.querySelector(".barra i").style.width = `${Math.round(p * 100)}%`; }, fin: () => capa.remove() };
}

// ---------------------------------------------------------------------------------------------
// Hoja inferior

let foco = null;
function abrirHoja(html, alAbrir) {
  foco = document.activeElement;
  $("#aviso").classList.remove("visible");
  hoja.innerHTML = `<div class="hoja-panel" role="dialog" aria-modal="true" aria-labelledby="hoja-titulo"><div class="hoja-asa"></div>${html}</div>`;
  hoja.hidden = false;
  document.body.style.overflow = "hidden";
  alAbrir?.(hoja.firstElementChild);
  (hoja.querySelector("[autofocus]") || hoja.querySelector("button"))?.focus();
}
function cerrarHoja() {
  hoja.hidden = true; hoja.innerHTML = ""; document.body.style.overflow = "";
  foco?.focus?.();
}
hoja.addEventListener("click", (ev) => { if (ev.target === hoja || ev.target.closest("[data-cerrar]")) cerrarHoja(); });
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !hoja.hidden) cerrarHoja(); });

// ---------------------------------------------------------------------------------------------
// Planificar

/**
 * modo: "nueva" (primera), "siguiente" (se añade detrás, sin tocar las anteriores) o "rehacer" (la que se está viendo).
 * op.repetir permite platos de semanas anteriores; op.sinPedidos deja para otra vez los del recetario.
 */
async function generar(modo, op = {}) {
  const rehace = modo === "rehacer" ? sem() : null;
  const previa = modo === "siguiente" ? estado.semanas.at(-1) : null;
  const inicio = rehace?.inicio || inicioSiguiente();
  const casa = copia(rehace ? rehace.casa : estado.patron);
  const c = ctxTrabajador(rehace);
  let manual = rehace?.manual || {};
  if (previa) { const ev = evSemana(previa); c.inventario = ev.sobrasInv; c.edad = ev.edadInv; }
  const pedidos = op.sinPedidos ? [] : [...new Set([...(rehace ? rehace.slots.filter((x) => x.pedido && x.receta).map((x) => x.receta) : []), ...estado.pedidos])]
    .filter((id) => D.recetas[id] && !D.recetas[id].faltan.length);
  const carga = cargando("Montando la semana", "Cuadrando precios, calorías y sobras…");
  try {
    let r, ventana;
    for (ventana of op.repetir ? [0] : [3, 2, 2]) { // la búsqueda es al azar: se da otra oportunidad antes de decir que no llega
      const rec = platosRecientes(inicio, ventana);
      if (ventana === 2 && !rec.length) continue; // sin historial no hace falta reintentar
      r = await pedir({ tipo: "planificar", ctx: { ...c, aj: { ...c.aj, recientes: rec } }, plan: semanaVacia(casa), pedidos }, carga.avance);
      if (r.ok || !rec.length) break;
    }
    if (!r.ok) {
      fallo = { minimo: r.minimo, minimoExtra: r.minimoExtra, presupuesto: c.presupuesto, extra: c.extra, historial: !op.repetir && platosRecientes(inicio, 2).length > 0, pedidos: pedidos.length, modo, op };
    } else {
      fallo = null;
      const nueva = {
        inicio, casa, ventana, inventario: c.inventario, edad: c.edad, manual, checks: {}, creada: Date.now(),
        slots: r.plan.slots.map(({ dia, toma, rac, receta, pedido }) => ({ dia, toma, rac, receta, fija: false, ...(pedido ? { pedido } : {}) })),
      };
      estado.semanas = [...estado.semanas.filter((s) => s.inicio !== inicio), nueva].sort((a, b) => a.inicio.localeCompare(b.inicio)).slice(-SEMANAS_GUARDADAS);
      const puestos = new Set(nueva.slots.filter((x) => x.pedido).map((x) => x.receta));
      estado.pedidos = estado.pedidos.filter((id) => !puestos.has(id));
      estado.ver.semana = estado.ver.compra = inicio;
      propagar(nueva);
      guardar();
      sessionStorage.setItem("recien", "1");
      if (!op.sinPedidos && estado.pedidos.length) avisar(`No caben todos: ${estado.pedidos.length} del recetario ${estado.pedidos.length === 1 ? "queda" : "quedan"} para el siguiente menú`);
    }
  } catch (err) {
    avisar("No se ha podido planificar: " + err.message);
  } finally {
    carga.fin();
    location.hash = "#/semana";
    pintar();
  }
}
function reintentar(cambios = {}) {
  const f = fallo; fallo = null;
  generar(f?.modo || (sem() ? "rehacer" : "nueva"), { ...f?.op, ...cambios });
}

async function ajustarHuecos() {
  // vuelve a planificar solo los huecos cuyo número de comensales ha cambiado
  const s = sem();
  const plan = { slots: s.slots.map((x) => {
    const rac = s.casa[x.dia][x.toma];
    const igual = rac === x.rac && (rac === 0 || x.receta);
    return { ...x, rac, receta: rac ? x.receta : null, pedido: x.pedido && rac > 0, fija: igual && rac > 0 };
  }) };
  const carga = cargando("Ajustando", "Recolocando los platos que cambian…");
  try {
    let r;
    // si con lo demás fijo no cuadra, se deja libre toda la semana menos lo pedido en el recetario, y si no, toda
    for (const fija of [(x) => x.fija, (x) => !!x.pedido, () => false]) {
      r = await pedir({ tipo: "planificar", ctx: ctxTrabajador(s), plan: { slots: plan.slots.map((x) => ({ ...x, fija: fija(x) })) } }, carga.avance);
      if (r.ok) break;
    }
    if (r.ok) {
      ponerPlatos(s, r.plan.slots.map((x, k) => ({ ...x, pedido: plan.slots[k].pedido && x.receta === plan.slots[k].receta })));
      fallo = null;
      avisar("Menú ajustado a quién come en casa");
    } else fallo = { minimo: r.minimo, minimoExtra: r.minimoExtra, presupuesto: Number(estado.aj.presupuesto), extra: Number(estado.aj.extra ?? 15), modo: "rehacer" };
  } finally { carga.fin(); pintar(); }
}
/** Cambia los platos de una semana ya guardada y pone al día las siguientes. */
function ponerPlatos(s, slots) {
  s.slots = slots.map((x, k) => ({ ...x, fija: false, pedido: !!x.pedido && x.receta === (s.slots[k].receta ?? x.receta) }));
  propagar(s); guardar();
}

function preguntarGenerar() {
  const s = sem();
  if (!s) return generar("nueva");
  const n = estado.pedidos.length;
  const pasada = fechaDia(s.inicio, 6) < fechaDia(lunesDeHoy(), 0);
  const ultima = estado.semanas.at(-1) === s;
  abrirHoja(`
    <div class="hoja-cab"><div><h2 id="hoja-titulo">Nueva semana</h2>
      <p>Las semanas que ya tienes y sus compras se quedan guardadas.${n ? ` ${n === 1 ? "Entrará el plato" : `Entrarán los ${n} platos`} que has elegido en el recetario.` : ""}</p></div>
      <button class="boton-icono" data-cerrar aria-label="Cerrar">${icono("cerrar")}</button></div>
    <div class="hoja-pie">
      <button class="boton primario ancho" data-modo="siguiente" autofocus>Planificar del ${rangoCorto(inicioSiguiente())}</button>
      <p class="explica">Cuenta con lo que sobre de la semana anterior (despensa, congelador, huevos…) y lo usa primero.</p>
      ${pasada ? "" : `<button class="boton ancho" data-modo="rehacer">Rehacer la del ${rangoCorto(s.inicio)}</button>
      <p class="explica">Si aún no has comprado: se cambian sus platos y su lista.</p>`}
      ${ultima ? `<button class="boton plano ancho" data-borrar>Borrar la del ${rangoCorto(s.inicio)}</button>` : ""}
    </div>`, (p) => p.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-modo]");
      if (b) { cerrarHoja(); return generar(b.dataset.modo); }
      const x = ev.target.closest("[data-borrar]");
      if (!x) return;
      if (!x.dataset.seguro) { x.dataset.seguro = "1"; x.textContent = "Toca otra vez para borrar su menú y su compra"; return; }
      if (estado.semanas.length === 1) { estado.inventario = s.inventario; estado.edad = s.edad; }
      estado.semanas = estado.semanas.filter((w) => w !== s);
      estado.ver = { semana: null, compra: null }; fallo = null;
      guardar(); cerrarHoja(); pintar(); avisar("Semana borrada");
    }));
}

async function cambiarPlato(k) {
  const w = sem();
  const s = w.slots[k];
  const r = D.recetas[s.receta];
  abrirHoja(`
    <div class="hoja-cab"><div><h2 id="hoja-titulo">Cambiar ${e(NOMBRE_TOMA[s.toma].toLowerCase())}</h2>
      <p>${e(DIAS[s.dia])}: ahora toca <b>${e(r.nombre)}</b>.</p></div>
      <button class="boton-icono" data-cerrar aria-label="Cerrar">${icono("cerrar")}</button></div>
    <ul class="alternativas" aria-busy="true"><li class="alternativa" style="padding:16px 4px;color:var(--tinta-2)">Buscando platos que cuadren con el presupuesto y la compra…</li></ul>
    <div class="hoja-pie">
      <button class="boton ancho" data-vetar>${icono("no")} No me gusta: no volver a proponerlo</button>
    </div>`, (p) => p.querySelector("[data-vetar]").addEventListener("click", (ev) => {
      if (!estado.aj.vetadas.includes(r.id)) estado.aj.vetadas.push(r.id);
      guardar();
      ev.currentTarget.innerHTML = `${icono("check")} No volverá a salir. Elige un plato para sustituirlo`;
      ev.currentTarget.disabled = true;
    }));
  let alts;
  try {
    alts = await pedir({ tipo: "alternativas", ctx: ctxTrabajador(w), plan: { slots: w.slots }, k });
  } catch (err) { avisar("Error: " + err.message); cerrarHoja(); return; }
  const ul = hoja.querySelector(".alternativas");
  if (!ul) return;
  ul.removeAttribute("aria-busy");
  const ev0 = evSemana(w);
  if (!alts.length) {
    ul.innerHTML = `<li class="alternativa" style="padding:16px 4px">No hay otro plato que encaje sin pasarse del presupuesto o sin dejar sobras. Prueba a subir el presupuesto o a rehacer la semana.</li>`;
    return;
  }
  ul.innerHTML = alts.map((a, n) => {
    const x = D.recetas[a.id];
    const dif = a.coste - ev0.coste - ev0.extra;
    const tambien = a.cambios.map((j) => `${nombreHueco(a.plan.slots[j])}: ${D.recetas[a.plan.slots[j].receta].nombre}`);
    return `<li class="alternativa"><button data-n="${n}">${foto(x, "mini")}
      <span><span class="plato">${e(x.nombre)}</span>
        <span class="meta">${e(capital(x.cocina))} · ${x.min} min · ${num.format(x.n.kcal)} kcal</span>
        ${tambien.length ? `<span class="tambien" style="display:block">También cambia ${e(tambien.join("; "))}</span>` : ""}</span>
      <span class="etiqueta-precio${dif < -0.005 ? " baja" : ""}">${dif >= 0 ? "+" : "−"}${eur.format(Math.abs(dif))}</span>
    </button></li>`;
  }).join("");
  ul.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-n]");
    if (!b) return;
    const a = alts[Number(b.dataset.n)];
    ponerPlatos(w, a.plan.slots);
    cerrarHoja(); pintar();
    avisar(a.cambios.length ? `Cambiado. También cambia ${nombreHueco(a.plan.slots[a.cambios[0]])} para no tirar nada` : "Plato cambiado");
  });
}

// ---------------------------------------------------------------------------------------------
// Pantallas

function cabecera(titulo, sub, acciones = "", pie = "") {
  return `<header class="cabecera"><div><h1>${titulo}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div>${acciones ? `<div class="acciones">${acciones}</div>` : ""}${pie}</header>`;
}

function avisoImposible() {
  if (!fallo) return "";
  const sinPedidos = fallo.pedidos ? `<button class="boton" data-sin-pedidos>Planificar sin los platos del recetario</button>` : "";
  if (fallo.minimo <= fallo.presupuesto + 1e-9 && fallo.minimoExtra > fallo.extra) {
    const subeE = Math.ceil(fallo.minimoExtra);
    return `<section class="imposible" aria-labelledby="imp-t">
    <h2 id="imp-t">Faltan botes de despensa</h2>
    <p>La semana cabe en ${eur.format(fallo.presupuesto)}, pero necesita <span class="cifra">${eur.format(fallo.minimoExtra)}</span> en botes que duran meses y el extra está en ${eur.format(fallo.extra)}.</p>
    <div class="acciones-nota"><button class="boton primario" data-subir-extra="${subeE}">Subir el extra a ${eur.format(subeE)} y planificar</button>${sinPedidos}</div></section>`;
  }
  if (fallo.minimo <= fallo.presupuesto + 1e-9 && !(fallo.minimoExtra > fallo.extra)) {
    return `<section class="imposible" aria-labelledby="imp-t">
    <h2 id="imp-t">No he cuadrado la semana</h2>
    <p>No he encontrado una semana sin repetir comidas ni cenas${fallo.historial ? " de las últimas tres semanas" : ""} y sin que sobre nada con estos tipos de cocina. Prueba a generar otra vez o a añadir tipos de cocina.</p>
    <div class="acciones-nota"><button class="boton primario" data-reintentar>Probar otra vez</button>${sinPedidos}
      ${fallo.historial ? `<button class="boton" data-repetir>Permitir repetir platos de semanas anteriores esta vez</button>` : ""}
      ${estado.aj.cocinas.length < COCINAS.length ? `<a class="boton" href="#/ajustes">Añadir más tipos de cocina</a>` : ""}</div></section>`;
  }
  const sube = Math.ceil(fallo.minimo);
  return `<section class="imposible" aria-labelledby="imp-t">
    <h2 id="imp-t">Con ${eur.format(fallo.presupuesto)} no llega</h2>
    <p>La semana más barata que he encontrado, sin tirar comida y con vuestras calorías, cuesta <span class="cifra">${eur.format(fallo.minimo)}</span>. No te propongo nada que se pase del presupuesto.</p>
    <div class="acciones-nota">
      <button class="boton primario" data-subir="${sube}">Subir el presupuesto a ${eur.format(sube)} y planificar</button>${sinPedidos}
      <a class="boton" href="#/casa">Marcar comidas fuera de casa</a>
      ${estado.aj.cocinas.length < COCINAS.length ? `<a class="boton" href="#/ajustes">Añadir más tipos de cocina</a>` : ""}
    </div></section>`;
}

function pantallaSemana() {
  const s = sem();
  const gen = `<button class="boton claro" data-generar>${icono("rehacer")}${s ? "Nueva" : "Generar"}</button>`;
  if (!s) {
    return cabecera("Menú semanal", rangoSemana(lunes()), gen) + avisoImposible() + `
      <section class="vacio">
        <h2>Aún no hay semana</h2>
        <p>Genero desayunos, comidas, cenas y tentempiés para los dos, con la lista de la compra de Mercadona, sin pasar de ${eur.format(estado.aj.presupuesto)} y sin que sobre nada que se estropee.</p>
        <ol class="pasos-vacio">
          <li><span><b>Marca las comidas fuera de casa</b><span>Esos huecos no se planifican ni se compran. <a href="#/casa">Ir a En casa</a></span></span></li>
          <li><span><b>Revisa lo que ya tienes</b><span>He supuesto aceite, sal, especias básicas, arroz, harina, cebolla y ajo.</span></span></li>
          <li><span><b>Genera la semana</b><span>Tarda unos segundos: prueba miles de combinaciones.</span></span></li>
        </ol>
        <div class="acciones-nota"><button class="boton primario" data-generar>Generar la semana</button><a class="boton" href="#/ajustes">Presupuesto y cocinas</a></div>
      </section>`;
  }
  const ev = evSemana(s);
  const pres = Number(estado.aj.presupuesto);
  const obj = objetivos(estado.perfil);
  const sobra = pres - ev.coste;
  const recien = sessionStorage.getItem("recien") === "1";
  sessionStorage.removeItem("recien");
  const dias = ev.dias.filter((d) => d.tomas);
  const media = dias.length ? dias.reduce((a, d) => a + d.kcal / d.objetivo, 0) / dias.length * obj.kcal : 0;
  const principales = s.slots.filter((x) => x.receta && x.rac && D.recetas[x.receta].tipo === "principal").map((x) => D.recetas[x.receta]);
  const pescado = principales.filter((r) => r.pescado).length;
  const legumbre = principales.filter((r) => r.legumbre).length;
  const roja = principales.filter((r) => r.carneRoja).length;

  let html = cabecera("Menú semanal", rangoSemana(s.inicio), gen, selectorSemanas("semana"));
  html += `<section class="cartel presupuesto${recien ? " entra" : ""}" aria-label="Coste de la compra">
    <div class="linea1"><span class="cifra total">${eur.format(ev.coste)}</span><span class="de">de ${eur.format(pres)}</span></div>
    <div class="barra" role="img" aria-label="${Math.round((ev.coste / pres) * 100)} % del presupuesto"><i style="width:${Math.min(100, (ev.coste / pres) * 100)}%"></i></div>
    <p class="resto">${sobra >= 0 ? `Te sobran ${eur.format(sobra)}` : `Te pasas ${eur.format(-sobra)}: cambia algún plato o rehaz la semana`}${ev.tiendas.includes("chino") ? " · incluye súper asiático (precio aproximado)" : " · todo en Mercadona"}</p>
    ${ev.extra > 0.005 ? `<p class="extra-botes">+ ${eur.format(ev.extra)} en botes de despensa<small>Salsas, especias y aceites que duran meses; aparte del presupuesto (máx. ${eur.format(Number(estado.aj.extra ?? 15))})</small></p>` : ""}
  </section>`;
  html += avisoImposible();
  html += `<div class="datos">
    <div class="dato"><b>${num.format(media)}</b><span>kcal al día de media; objetivo ${num.format(obj.kcal)}</span></div>
    <div class="dato${ev.desperdicio ? "" : " bien"}"><b>${ev.desperdicio ? num.format(ev.desperdicio) + " g" : "0 g"}</b><span>de comida a la basura</span></div>
    <div class="dato"><b>${ev.compra.length}</b><span>productos en la <a href="#/compra" data-compra-de="${s.inicio}">lista</a></span></div>
  </div>`;
  if (casaCambiada(s)) {
    html += `<div class="nota atencion">${icono("alerta")}<div><h3>Ha cambiado quién come en casa</h3><p>El menú y la lista aún no lo tienen en cuenta.</p><div class="acciones-nota"><button class="boton primario" data-ajustar>Ajustar el menú</button></div></div></div>`;
  }
  if (ev.congelar.length) {
    html += `<div class="nota atencion">${icono("copo")}<div><h3>Al volver de la compra</h3><p>Congela lo que no se usa esta semana; aparecerá en «En casa»:</p><ul>${ev.congelar.map((c) => `<li>${e(cantidad(c.id, c.g))} de ${e(D.ing[c.id].nombre.toLowerCase())}</li>`).join("")}</ul></div></div>`;
  }
  if (ev.desperdicio) {
    html += `<div class="nota atencion">${icono("alerta")}<div><h3>Sobraría comida</h3><p>${ev.tirar.map((t) => `${e(cantidad(t.id, t.g))} de ${e(D.ing[t.id].nombre.toLowerCase())}`).join(", ")}. Cambia algún plato o rehaz la semana.</p></div></div>`;
  }
  const hayHistorial = platosRecientes(s.inicio, 3).length > 0;
  html += `<p class="resumen-sano">${hayHistorial ? `Menú ${TEXTO_VENTANA[s.ventana ?? 3]}. ` : ""}Esta semana: <b>${pescado}</b> ${pescado === 1 ? "plato" : "platos"} de pescado, <b>${legumbre}</b> de legumbre o tofu y <b>${roja}</b> de carne roja.</p>`;

  for (let d = 0; d < 7; d++) {
    const di = ev.dias[d];
    const fecha = fechaDia(s.inicio, d);
    const dev = di.tomas ? (di.kcal - di.objetivo) / di.objetivo : 0;
    html += `<section class="dia" aria-labelledby="dia-${d}"><div class="dia-cab">
      <h2 id="dia-${d}">${DIAS[d]}<small>${fecha.getDate()}</small></h2>
      ${di.tomas ? `<p class="kcal${Math.abs(dev) > 0.1 ? " fuera-rango" : ""}"><b>${num.format(di.kcal)}</b> / ${num.format(di.objetivo)} kcal</p>` : `<p class="kcal">Fuera todo el día</p>`}
    </div><ul class="tomas">`;
    s.slots.forEach((x, k) => {
      if (x.dia !== d) return;
      if (!x.rac || !x.receta) {
        html += `<li class="toma fuera"><div style="padding:8px 0"><span class="que">${NOMBRE_TOMA[x.toma]}</span><span class="plato">${x.rac ? "Sin plato" : "Fuera de casa"}</span></div></li>`;
        return;
      }
      const r = D.recetas[x.receta];
      html += `<li class="toma"><a href="#/receta/${k}">${foto(r, "mini")}<span class="cuerpo">
        <span class="que">${NOMBRE_TOMA[x.toma]}${x.rac === 1 ? `<span class="chip-persona">${icono("persona")}1</span>` : ""}${x.pedido ? `<span class="chip-persona solo">Elegido</span>` : ""}</span>
        <span class="plato" style="display:block">${e(r.nombre)}</span>
        <span class="meta" style="display:block">${e(capital(r.cocina))}${r.origen ? ` (${e(r.origen)})` : ""} · ${r.min} min · ${num.format(r.n.kcal)} kcal</span></span>
      </a><button class="boton-icono" data-cambiar="${k}" aria-label="Cambiar ${e(r.nombre)}">${icono("cambiar")}</button></li>`;
    });
    html += `</ul></section>`;
  }
  html += `<p class="pie">Calorías y nutrientes aproximados. Es una orientación general, no sustituye a un profesional de la salud.</p>`;
  return html;
}

function pantallaReceta(k) {
  const w = sem(), s = w?.slots[k];
  if (!s || !s.receta) return pantallaSemana();
  const r = D.recetas[s.receta];
  const ev = evSemana(w);
  const aj = ev.ajustes[k] || {};
  const rac = s.rac;
  // nutrición por ración con los ajustes de cantidades
  const n = { ...r.n };
  for (const [id, dg] of Object.entries(aj)) {
    const i = D.ing[id], f = (dg * i.ce) / 100 / rac;
    n.kcal += i.n[0] * f; n.p += i.n[1] * f; n.g += i.n[2] * f; n.hc += i.n[3] * f; n.fibra += i.n[4] * f;
  }
  let html = `<header class="cabecera con-atras receta-cab"><a class="volver" href="#/semana">${icono("atras")}Semana</a>
    <div><h1>${e(r.nombre)}</h1></div>
    <div class="receta-meta"><span>${e(NOMBRE_TOMA[s.toma])} del ${e(DIAS[s.dia].toLowerCase())}</span><span>${e(capital(r.cocina))}${r.origen ? ` · ${e(r.origen)}` : ""}</span><span>${icono("reloj")}${r.min} min</span><span>${r.dificultad === "facil" ? "Fácil" : "Dificultad media"}</span><span>${icono("persona")}${rac === 1 ? "1 ración" : "2 raciones"}</span></div>
  </header>`;
  html += fotoGrande(r);
  html += cuerpoReceta(r, n, rac, aj);
  html += `<section class="seccion"><button class="boton ancho" data-cambiar="${k}">${icono("cambiar")}Cambiar este plato</button></section><div style="height:32px"></div>`;
  return html;
}

function fotoGrande(r) {
  const f = datos.fotos?.[r.id];
  return `<figure class="foto-grande">${foto(r, "foto", "eager")}${f ? `<figcaption>Foto orientativa: <a href="${e(f.pag)}" target="_blank" rel="noopener">${e(f.autor || "autor en la fuente")}</a>, ${f.licUrl ? `<a href="${e(f.licUrl)}" target="_blank" rel="noopener">${e(f.lic)}</a>` : e(f.lic)}, reducida</figcaption>` : ""}</figure>`;
}

/** Nutrición, ingredientes y pasos; lo comparten la receta de una semana y la ficha del recetario. */
function cuerpoReceta(r, n, rac, aj) {
  let html = `<div class="macros" role="group" aria-label="Por ración">
    <div><b>${num.format(n.kcal)}</b><span>kcal</span></div><div><b>${num.format(n.p)}<small> g</small></b><span>proteína</span></div>
    <div><b>${num.format(n.hc)}<small> g</small></b><span>hidratos</span></div><div><b>${num.format(n.g)}<small> g</small></b><span>grasa</span></div><div><b>${num.format(n.fibra)}<small> g</small></b><span>fibra</span></div></div>
    <p class="macros-nota">Por ración, aproximado.</p>`;
  html += `<section class="seccion"><h2>Ingredientes<small>${rac === 1 ? "para 1" : "para 2"}</small></h2><ul class="ingredientes">`;
  for (const [id, g0] of Object.entries(r.ing)) {
    const g = (g0 * rac) / 2;
    const extra = aj[id] || 0;
    const total = g + extra;
    const i = D.ing[id];
    let nota = "";
    if (Math.abs(extra) >= 2) {
      nota = extra > 0
        ? `<small class="ajuste">+${gramos(id, extra)} para terminar el envase</small>`
        : `<small class="ajuste menos">${gramos(id, extra).replace("-", "−")} para no abrir otro envase</small>`;
    } else if (i.ud && !/al gusto|cuchar|pizca/.test(cantidad(id, total)) && !cantidad(id, total).endsWith(" g") && !cantidad(id, total).endsWith(" ml")) {
      nota = `<small>${gramos(id, total)}</small>`;
    }
    html += `<li><span>${e(i.nombre)}${i.soloChino ? ' <small style="color:var(--tinta-2)">(súper asiático)</small>' : ""}</span><span class="cant">${e(cantidad(id, total))}${nota}</span></li>`;
  }
  html += `</ul>${r.equipo.length ? `<div class="equipo">${r.equipo.map((q) => `<span>${e(EQUIPO[q])}</span>`).join("")}</div>` : ""}</section>`;
  html += `<section class="seccion"><h2>Preparación</h2><ol class="pasos">${r.pasos.map((p) => `<li>${e(p)}</li>`).join("")}</ol>
    ${r.nota ? `<div class="nota" style="margin:16px 0 0">${icono("alerta")}<p>${e(r.nota)}</p></div>` : ""}</section>`;
  return html;
}

// ---- Recetario

const NOMBRE_TIPO = { principal: "Comida o cena", desayuno: "Desayuno", tentempie: "Tentempié" };
const ORDEN_TIPO = ["principal", "desayuno", "tentempie"];
const ancla = (c) => "cocina-" + c.replace(/\s/g, "-");

function botonPedir(r, largo) {
  if (r.faltan.length) return `<button class="boton pedir" disabled>Sin ingredientes en tienda</button>`;
  const si = estado.pedidos.includes(r.id);
  return `<button class="boton pedir${si ? " primario" : ""}${largo ? " ancho" : ""}" data-pedir="${r.id}" aria-pressed="${si}"${largo ? "" : ` aria-label="${si ? "Quitar" : "Añadir"} ${e(r.nombre)} ${si ? "del" : "al"} próximo menú semanal"`}>${icono(si ? "check" : "mas")}${si ? (largo ? "En el próximo menú. Quitar" : "Añadido") : largo ? "Añadir al próximo menú semanal" : "Próximo menú"}</button>`;
}

function pantallaRecetario() {
  const recetas = Object.values(D.recetas);
  const n = estado.pedidos.length;
  let html = cabecera("Recetario", `${recetas.length} platos de ${COCINAS.length} cocinas`);
  html += `<nav class="indice" aria-label="Tipos de cocina">${COCINAS.map((c) => `<button data-ir="${ancla(c)}">${e(capital(c))}</button>`).join("")}</nav>`;
  html += `<section class="seccion pedidos"><h2>Próximo menú<small>${n || ""}</small></h2>`;
  html += n
    ? `<ul class="lista-simple">${estado.pedidos.filter((id) => D.recetas[id]).map((id) => `<li><a href="#/plato/${id}">${e(D.recetas[id].nombre)}</a><button class="boton-icono" data-pedir="${id}" aria-label="Quitar ${e(D.recetas[id].nombre)} del próximo menú">${icono("cerrar")}</button></li>`).join("")}</ul>
      <button class="boton primario ancho" data-generar>Generar menú</button>`
    : `<p class="leyenda sin-margen">Añade los platos que te apetezcan y entrarán seguro en el siguiente menú que generes.</p>`;
  html += `</section>`;
  for (const c of COCINAS) {
    const lista = recetas.filter((r) => r.cocina === c).sort((a, b) => ORDEN_TIPO.indexOf(a.tipo) - ORDEN_TIPO.indexOf(b.tipo) || a.nombre.localeCompare(b.nombre, "es"));
    if (!lista.length) continue;
    html += `<section class="seccion cocina" id="${ancla(c)}" tabindex="-1"><h2>${e(capital(c))}<small>${lista.length} platos</small></h2><ul class="platos">${lista.map((r) => `<li>
      <a href="#/plato/${r.id}">${foto(r)}<span class="que">${NOMBRE_TIPO[r.tipo]}</span><span class="plato">${e(r.nombre)}</span><span class="meta">${r.min} min · ${num.format(r.n.kcal)} kcal</span></a>${botonPedir(r)}</li>`).join("")}</ul></section>`;
  }
  return html + `<p class="pie">Las fotos son orientativas: platos iguales o parecidos, de autores que las comparten con licencia libre. El crédito está en la ficha de cada plato.</p>`;
}

function pantallaPlato(id) {
  const r = D.recetas[id];
  if (!r) return pantallaRecetario();
  const notas = [estado.aj.vetadas.includes(id) ? "Lo tienes marcado como «No me gusta»; si lo añades, se quita la marca." : "", r.chino ? "Lleva algún ingrediente del súper asiático." : ""].filter(Boolean);
  return `<header class="cabecera con-atras receta-cab"><a class="volver" href="#/recetario">${icono("atras")}Recetario</a>
    <div><h1>${e(r.nombre)}</h1></div>
    <div class="receta-meta"><span>${NOMBRE_TIPO[r.tipo]}</span><span>${e(capital(r.cocina))}${r.origen ? ` · ${e(r.origen)}` : ""}</span><span>${icono("reloj")}${r.min} min</span><span>${r.dificultad === "facil" ? "Fácil" : "Dificultad media"}</span></div>
  </header>${fotoGrande(r)}<section class="seccion pedir-ficha">${botonPedir(r, true)}${notas.map((x) => `<p class="explica">${x}</p>`).join("")}</section>${cuerpoReceta(r, r.n, 2, {})}<div style="height:32px"></div>`;
}

function alternarPedido(id) {
  const r = D.recetas[id], si = estado.pedidos.includes(id);
  estado.pedidos = si ? estado.pedidos.filter((x) => x !== id) : [...estado.pedidos, id];
  if (!si) estado.aj.vetadas = estado.aj.vetadas.filter((x) => x !== id);
  guardar();
  avisar(si ? "Quitado del próximo menú" : "Entrará en el próximo menú");
}

function pantallaCompra() {
  const s = sem("compra");
  if (!s) return cabecera("Compra", "") + `<section class="vacio"><h2>No hay lista todavía</h2><p>La lista sale del menú de la semana.</p><div class="acciones-nota"><a class="boton primario" href="#/semana">Ir a la semana</a></div></section>`;
  const ev = evSemana(s);
  const checks = s.checks || {};
  const clave = (c) => `${c.id}|${c.pid}`;
  const falta = ev.compra.filter((c) => !checks[clave(c)]);
  const costeFalta = falta.reduce((a, c) => a + c.total, 0);
  let html = cabecera("Compra", rangoSemana(s.inicio), "", selectorSemanas("compra"));
  html += `<section class="cartel compra-cartel" aria-label="Total"><span class="cifra total">${eur.format(ev.coste + ev.extra)}</span>
    <p class="falta">${!falta.length ? "<b>¡Todo!</b>Lista completa" : falta.length === ev.compra.length ? `<b>${ev.compra.length}</b>productos por coger` : `<b>${eur.format(costeFalta)}</b>por coger · ${ev.compra.length - falta.length} de ${ev.compra.length}`}</p></section>`;
  const tiendas = [["mercadona", "Mercadona"], ["chino", "Súper asiático"]];
  for (const [t, nombre] of tiendas) {
    const items = ev.compra.filter((c) => c.tienda === t);
    if (!items.length) continue;
    const sub = items.reduce((a, c) => a + c.total, 0);
    html += `<section class="tienda" aria-labelledby="t-${t}"><h2 id="t-${t}">${nombre}<small>${items.length} productos · ${eur.format(sub)}</small></h2>`;
    if (t === "chino") html += `<p class="aprox">Precios aproximados; corrígelos en Ajustes si en tu tienda son otros.</p>`;
    const pasillos = {};
    for (const c of items) (pasillos[c.pasillo || "Otros"] ||= []).push(c);
    for (const [p, lista] of Object.entries(pasillos).sort(([a], [b]) => a.localeCompare(b, "es"))) {
      if (t === "mercadona") html += `<h3 class="pasillo">${e(p)}</h3>`;
      html += `<ul class="articulos">${lista.map((c) => {
        const k = clave(c);
        const formato = c.pieza ? `${c.n > 1 ? "piezas" : "pieza"} de unos ${num.format(c.g)} g` : `${(c.formato || "envase").toLowerCase()} de ${num.format(c.g)} ${LIQUIDOS.has(c.id) ? "ml" : "g"}`;
        return `<li class="articulo"><label>
          <input type="checkbox" data-check="${e(k)}" ${checks[k] ? "checked" : ""}>
          <span class="caja">${icono("check")}</span>
          <span class="texto"><span class="nombre"><b>${c.n}×</b>${e(c.nombre)}</span><span class="detalle">${e(formato)} · para ${e(D.ing[c.id].nombre.toLowerCase())}${c.bote ? " · <b>bote de despensa</b>" : ""}</span></span>
          <span class="etiqueta-precio${c.bote ? " bote" : ""}">${eur.format(c.total)}</span>
        </label></li>`;
      }).join("")}</ul>`;
    }
    html += `</section>`;
  }
  const usados = Object.keys(s.inventario || {}).filter((id) => ev.compra.every((c) => c.id !== id) && s.slots.some((x) => x.receta && x.rac && D.recetas[x.receta].ing[id]));
  if (usados.length) {
    html += `<section class="tienda"><h2>Ya en casa<small>no hace falta comprar</small></h2><ul class="en-casa-lista">${usados.map((id) => `<li>${e(D.ing[id].nombre)}</li>`).join("")}</ul></section>`;
  }
  html += `<section class="seccion"><button class="boton ancho" data-desmarcar ${falta.length === ev.compra.length ? "disabled" : ""}>Desmarcar todo</button></section><div style="height:32px"></div>`;
  return html;
}

function pantallaCasa() {
  const s = sem();
  const casa = s ? s.casa : estado.patron;
  let html = cabecera("En casa", s ? rangoSemana(s.inicio) : "Semana tipo", "", selectorSemanas("semana"));
  html += `<section class="seccion" style="margin-top:24px"><h2>Quién come en casa</h2>
    <p class="leyenda">Toca una casilla para cambiar entre 2, 1 y fuera. Toca el día para marcarlo entero fuera. Lo que es fuera no se planifica ni se compra.</p></section>
    <div class="rejilla" role="grid" aria-label="Comensales por día y comida">
      <span></span>${TOMAS.map((t) => `<span class="col">${t === "tentempie" ? "Tentemp." : NOMBRE_TOMA[t]}</span>`).join("")}`;
  for (let d = 0; d < 7; d++) {
    html += `<button class="fila-dia" data-dia="${d}" aria-label="${DIAS[d]}: todo fuera o todo en casa">${DIAS[d].slice(0, 3)}</button>`;
    for (const t of TOMAS) {
      const rac = casa[d][t];
      const txt = rac === 0 ? "Fuera" : `<span class="personas">${icono("persona").repeat(rac)}</span>`;
      html += `<button class="celda" data-d="${d}" data-t="${t}" data-rac="${rac}" aria-label="${DIAS[d]}, ${NOMBRE_TOMA[t]}: ${rac === 0 ? "fuera de casa" : rac === 1 ? "1 persona" : "2 personas"}">${txt}</button>`;
    }
  }
  html += `</div>`;
  if (s) {
    html += `<div class="seccion" style="margin-top:16px;display:grid;gap:8px">
      ${casaCambiada(s) ? `<button class="boton primario" data-ajustar>Ajustar el menú a estos cambios</button>` : ""}
      <button class="boton" data-patron>Usar como semana tipo para las próximas</button></div>`;
  }
  // inventario
  const { inventario: inv = {}, edad = {} } = s || estado;
  const ids = Object.keys(inv).filter((id) => D.ing[id] && inv[id] > 0).sort((a, b) => D.ing[a].nombre.localeCompare(D.ing[b].nombre, "es"));
  html += `<section class="seccion"><h2>Lo que hay en casa<small>${ids.length}</small></h2>
    <p class="leyenda" style="margin:12px 0 0">${s ? "Al empezar esta semana. " : ""}Se usa antes de comprar. Lo que sobre (despensa, congelador, huevos…) pasa a la semana siguiente. Corrígelo si algo no cuadra.</p>
    <ul class="inventario">`;
  for (const id of ids) {
    const i = D.ing[id];
    const ed = edad[id] || 0;
    const viejo = i.vida === "larga" && ed >= 2;
    const u = LIQUIDOS.has(id) ? "ml" : "g";
    html += `<li class="${viejo ? "viejo" : ""}"><span class="nombre">${e(i.nombre)}<small>${viejo ? "Úsalo pronto: lleva " + ed + " semanas" : i.vida === "congelable" || i.vida === "congelado" ? "En el congelador" : PERECEDERO.has(i.vida) ? "Fresco" : "Despensa"}</small></span>
      <span class="paso-cant"><input type="number" inputmode="numeric" min="0" step="10" value="${Math.round(inv[id])}" data-inv="${id}" aria-label="Cantidad de ${e(i.nombre)} en ${u}"><span>${u}</span>
      <button class="boton-icono" data-quitar="${id}" aria-label="Quitar ${e(i.nombre)}">${icono("cerrar")}</button></span></li>`;
  }
  if (!ids.length) html += `<li><span class="nombre" style="font-weight:400;color:var(--tinta-2)">No hay nada apuntado.</span></li>`;
  const opciones = Object.values(D.ing).filter((i) => !inv[i.id] && i.compras.length).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  html += `</ul><form class="anadir" data-anadir>
      <select class="entrada" name="id" aria-label="Ingrediente">${opciones.map((i) => `<option value="${i.id}">${e(i.nombre)}</option>`).join("")}</select>
      <input class="entrada" name="g" type="number" inputmode="numeric" min="1" value="100" aria-label="Cantidad">
      <button class="boton" type="submit">${icono("mas")}Añadir</button>
    </form></section><div style="height:32px"></div>`;
  return html;
}

function pantallaAjustes() {
  const a = estado.aj, p = estado.perfil;
  const o = objetivos(p);
  const s = sem(), ev = evSemana(s);
  let html = cabecera("Ajustes", "");
  html += `<section class="seccion" style="margin-top:24px"><h2>Compra</h2>
    <label class="campo"><span>Presupuesto máximo por semana</span>
      <span style="display:flex;align-items:center;gap:8px"><input class="entrada euros" type="number" inputmode="decimal" min="20" step="1" value="${a.presupuesto}" data-aj="presupuesto"> <b class="cifra" style="font-size:1.75rem">€</b></span>
      <small>Nunca se genera una semana que lo supere. Para dos personas con todas las comidas en casa, el mínimo suele rondar los 80–90 €.</small>
      ${ev && ev.coste > a.presupuesto ? `<small style="color:var(--coral-tinta);font-weight:600">La semana del ${rangoCorto(s.inicio)} cuesta ${eur.format(ev.coste)}: rehazla para ajustarla.</small>` : ""}
    </label>
    <label class="campo"><span>Extra para botes de despensa</span>
      <span style="display:flex;align-items:center;gap:8px"><input class="entrada euros" type="number" inputmode="decimal" min="0" step="1" value="${a.extra ?? 15}" data-aj="extra"> <b class="cifra" style="font-size:1.75rem">€</b></span>
      <small>Salsas, especias y aceites que se compran una vez y duran meses (gochujang, miso, comino, soja…). Se cuentan aparte del presupuesto semanal y nunca pasan de esta cifra.</small>
    </label>
    <label class="interruptor"><span>Súper asiático<small>Para gochujang, salsa de pescado, miso, udon… Precios aproximados.</small></span><input type="checkbox" data-aj="chino" ${a.chino ? "checked" : ""}></label>
    <label class="interruptor"><span>Solo recetas fáciles<small>Si está apagado, también salen las de dificultad media.</small></span><input type="checkbox" data-aj="facil" ${a.dificultad === "facil" ? "checked" : ""}></label>
  </section>
  <section class="seccion"><h2>Tipos de cocina</h2><p class="leyenda" style="margin:12px 0">Para comidas y cenas. Cuantas más, más variedad y más fácil cuadrar el presupuesto.</p>
    <div class="chips">${COCINAS.map((c) => `<label class="chip"><input type="checkbox" data-cocina="${c}" ${a.cocinas.includes(c) ? "checked" : ""}><span>${capital(c)}</span></label>`).join("")}</div>
  </section>
  <section class="seccion"><h2>Vosotros</h2>
    <div class="pareja" style="margin-top:12px">
      <label>Peso (kg)<input class="entrada" type="number" inputmode="decimal" step="0.5" value="${p.peso}" data-perfil="peso"></label>
      <label>Altura (cm)<input class="entrada" type="number" inputmode="numeric" value="${p.altura}" data-perfil="altura"></label>
      <label>Edad<input class="entrada" type="number" inputmode="numeric" value="${p.edad}" data-perfil="edad"></label>
    </div>
    <div class="pareja" style="margin-top:12px;grid-template-columns:1fr 1fr">
      <label>Peso objetivo (kg)<input class="entrada" type="number" inputmode="decimal" step="0.5" value="${p.objetivo}" data-perfil="objetivo"></label>
      <label>Actividad<select class="entrada" data-perfil="actividad">
        ${[[1.2, "Sedentaria"], [1.375, "Ligera (1–3 días)"], [1.55, "Moderada (3–5 días)"], [1.725, "Alta (6–7 días)"]].map(([v, t]) => `<option value="${v}" ${Number(p.actividad) === v ? "selected" : ""}>${t}</option>`).join("")}
      </select></label>
    </div>
    <div class="objetivos">
      <div><b>${num.format(o.kcal)}</b><span>kcal al día cada uno (gasto ${num.format(o.tdee)} − 500)</span></div>
      <div><b>${o.proteina} g</b><span>de proteína al día</span></div>
      <div><b>${o.imc.toFixed(1).replace(".", ",")}</b><span>IMC actual; sano entre ${num.format(o.sano[0])} y ${num.format(o.sano[1])} kg</span></div>
      <div><b>${o.semanas ? "~" + o.semanas : "—"}</b><span>semanas hasta ${num.format(p.objetivo)} kg a medio kilo por semana</span></div>
    </div>
    <p class="descargo">Estimación con la fórmula de Mifflin-St Jeor. Es una orientación general; si tenéis alguna condición médica, consultad a un profesional.</p>
  </section>`;
  const vetadas = a.vetadas.filter((id) => D.recetas[id]);
  html += `<section class="seccion"><h2>No me gusta<small>${vetadas.length}</small></h2><ul class="lista-simple">
    ${vetadas.length ? vetadas.map((id) => `<li><span>${e(D.recetas[id].nombre)}</span><button class="boton plano" data-permitir="${id}">Volver a permitir</button></li>`).join("") : `<li><span style="color:var(--tinta-2)">Ningún plato vetado. Se vetan desde «Cambiar plato».</span></li>`}
  </ul></section>`;
  html += `<section class="seccion"><h2>Precios del súper asiático</h2><ul class="lista-simple">
    ${datos.chino.map((c) => `<li><span>${e(c.nombre)}<small style="display:block;color:var(--tinta-2);font-size:.8125rem">${e(c.formato)} de ${c.g} ${["salsa_pescado", "aceite_sesamo", "mirin", "vinagre_arroz"].includes(c.id) ? "ml" : "g"}</small></span>
      <span class="paso-cant"><input type="number" inputmode="decimal" step="0.05" min="0" value="${estado.preciosChino[c.id] ?? c.precio}" data-chino="${c.id}" aria-label="Precio de ${e(c.nombre)}"><span>€</span></span></li>`).join("")}
  </ul></section>`;
  html += `<p class="pie">Precios de Mercadona del ${new Date(datos.fecha + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })} (almacén ${e(datos.almacen)}). ${Object.keys(D.recetas).length} recetas, ninguna con berenjena ni alcachofa. Todo se guarda solo en este móvil.</p>`;
  return html;
}

// ---------------------------------------------------------------------------------------------
// Rutas y eventos

function pintar() {
  const [, ruta = "semana", arg] = (location.hash || "#/semana").split("/");
  const pestana = { receta: "semana", plato: "recetario" }[ruta] || ruta;
  document.querySelectorAll(".pestanas a").forEach((a) => { if (a.dataset.pestana === pestana) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const html = ruta === "receta" ? pantallaReceta(Number(arg))
    : ruta === "compra" ? pantallaCompra()
    : ruta === "recetario" ? pantallaRecetario()
    : ruta === "plato" ? pantallaPlato(arg)
    : ruta === "casa" ? pantallaCasa()
    : ruta === "ajustes" ? pantallaAjustes()
    : pantallaSemana();
  vista.innerHTML = html;
  $(".semanas [aria-pressed=true]")?.scrollIntoView({ inline: "center", block: "nearest" });
  const titulos = { semana: "Menú semanal", receta: "Receta", compra: "Lista de la compra", recetario: "Recetario", plato: "Receta", casa: "En casa", ajustes: "Ajustes" };
  document.title = `${titulos[ruta] || "Menú semanal"} · Menú semanal`;
}

let rutaPrevia = null, platoAbierto = null; // { id, arriba }: ficha abierta desde el recetario y dónde estaba en pantalla
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.addEventListener("hashchange", () => {
  const ruta = location.hash.split("/")[1];
  const cambia = ruta !== rutaPrevia;
  const vuelve = ruta === "recetario" && rutaPrevia === "plato" && platoAbierto;
  pintar();
  if (cambia) { vista.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  const plato = vuelve && $(`.platos a[href="#/plato/${platoAbierto.id}"]`);
  if (plato) { window.scrollTo(0, plato.getBoundingClientRect().top - platoAbierto.arriba); plato.focus({ preventScroll: true }); }
  rutaPrevia = ruta;
});

vista.addEventListener("click", (ev) => {
  const enlace = ev.target.closest("[data-compra-de]"); // la lista de la semana que se está viendo
  if (enlace) { estado.ver.compra = enlace.dataset.compraDe; guardar(); return; }
  const ficha = ev.target.closest(".platos a");
  if (ficha) { platoAbierto = { id: ficha.getAttribute("href").split("/").pop(), arriba: ficha.getBoundingClientRect().top }; return; }
  const t = ev.target.closest("button");
  if (!t) return;
  if (t.matches("[data-ver]")) {
    estado.ver[t.dataset.donde] = t.dataset.ver; fallo = null; guardar(); pintar(); window.scrollTo(0, 0);
    return $(`[data-ver="${t.dataset.ver}"]`)?.focus({ preventScroll: true });
  }
  if (t.matches("[data-ir]")) { const c = document.getElementById(t.dataset.ir); c?.scrollIntoView(); return c?.focus({ preventScroll: true }); }
  if (t.matches("[data-pedir]")) {
    const id = t.dataset.pedir, enLista = !!t.closest(".pedidos"), antes = t.getBoundingClientRect().top;
    alternarPedido(id); pintar();
    const b = $(`.pedir[data-pedir="${id}"]`); // que el botón pulsado no se mueva al crecer la lista de arriba
    if (b && !enLista) { window.scrollBy(0, b.getBoundingClientRect().top - antes); b.focus({ preventScroll: true }); }
    return;
  }
  if (t.matches("[data-generar]")) return preguntarGenerar();
  if (t.matches("[data-cambiar]")) return cambiarPlato(Number(t.dataset.cambiar));
  if (t.matches("[data-ajustar]")) return ajustarHuecos();
  if (t.matches("[data-reintentar]")) return reintentar();
  if (t.matches("[data-repetir]")) return reintentar({ repetir: true });
  if (t.matches("[data-sin-pedidos]")) return reintentar({ sinPedidos: true });
  if (t.matches("[data-subir-extra]")) { estado.aj.extra = Number(t.dataset.subirExtra); guardar(); return reintentar(); }
  if (t.matches("[data-subir]")) { estado.aj.presupuesto = Number(t.dataset.subir); guardar(); return reintentar(); }
  if (t.matches("[data-desmarcar]")) { sem("compra").checks = {}; guardar(); return pintar(); }
  if (t.matches("[data-permitir]")) { estado.aj.vetadas = estado.aj.vetadas.filter((x) => x !== t.dataset.permitir); guardar(); return pintar(); }
  if (t.matches("[data-quitar]")) { corregirInventario(t.dataset.quitar, 0); return pintar(); }
  if (t.matches("[data-patron]")) { estado.patron = copia(sem().casa); guardar(); return avisar("Guardada como semana tipo"); }
  if (t.matches(".celda") || t.matches(".fila-dia")) {
    const casa = sem()?.casa || estado.patron;
    if (t.matches(".celda")) {
      const { d, t: toma } = t.dataset;
      casa[d][toma] = { 2: 1, 1: 0, 0: 2 }[casa[d][toma]];
    } else {
      const d = t.dataset.dia;
      const todoFuera = TOMAS.every((x) => casa[d][x] === 0);
      for (const x of TOMAS) casa[d][x] = todoFuera ? 2 : 0;
    }
    guardar();
    const y = window.scrollY;
    pintar(); window.scrollTo(0, y);
    const mismo = t.matches(".celda") ? `.celda[data-d="${t.dataset.d}"][data-t="${t.dataset.t}"]` : `.fila-dia[data-dia="${t.dataset.dia}"]`;
    $(mismo)?.focus();
  }
});

vista.addEventListener("change", (ev) => {
  const t = ev.target;
  if (t.matches("[data-check]")) {
    const checks = (sem("compra").checks ||= {});
    if (t.checked) checks[t.dataset.check] = true; else delete checks[t.dataset.check];
    guardar();
    const y = window.scrollY; pintar(); window.scrollTo(0, y);
    $(`[data-check="${CSS.escape(t.dataset.check)}"]`)?.focus();
    return;
  }
  if (t.matches("[data-inv]")) {
    corregirInventario(t.dataset.inv, Math.max(0, Number(t.value) || 0)); return;
  }
  if (t.matches("[data-aj]")) {
    const k = t.dataset.aj;
    if (k === "presupuesto") estado.aj.presupuesto = Math.max(1, Number(t.value) || 90);
    if (k === "extra") estado.aj.extra = Math.max(0, Number(t.value) || 0);
    if (k === "chino") estado.aj.chino = t.checked;
    if (k === "facil") estado.aj.dificultad = t.checked ? "facil" : "media";
    guardar(); pintar(); return;
  }
  if (t.matches("[data-cocina]")) {
    const c = t.dataset.cocina;
    estado.aj.cocinas = t.checked ? [...new Set([...estado.aj.cocinas, c])] : estado.aj.cocinas.filter((x) => x !== c);
    if (!estado.aj.cocinas.length) { estado.aj.cocinas = [c]; t.checked = true; avisar("Deja al menos un tipo de cocina"); }
    guardar(); return;
  }
  if (t.matches("[data-perfil]")) {
    const v = Number(t.value);
    if (v > 0) estado.perfil[t.dataset.perfil] = v;
    guardar(); const y = window.scrollY; pintar(); window.scrollTo(0, y); return;
  }
  if (t.matches("[data-chino]")) {
    const v = Number(t.value);
    if (v >= 0) estado.preciosChino[t.dataset.chino] = v;
    D = prepararDatos(datos, estado.preciosChino);
    guardar(); return;
  }
});

vista.addEventListener("submit", (ev) => {
  const f = ev.target.closest("[data-anadir]");
  if (!f) return;
  ev.preventDefault();
  const id = f.elements.id.value, g = Number(f.elements.g.value);
  if (id && g > 0) { corregirInventario(id, g); pintar(); avisar(`${D.ing[id].nombre}: apuntado`); }
});

// ---------------------------------------------------------------------------------------------
// Arranque

(async function iniciar() {
  try {
    datos = await (await fetch("datos.json")).json();
  } catch {
    vista.innerHTML = `<section class="vacio"><h2>No se pudieron cargar los datos</h2><p>Abre la app con conexión una vez para que quede guardada en el móvil.</p></section>`;
    return;
  }
  estado = cargar();
  D = prepararDatos(datos, estado.preciosChino);
  if (!estado.inventario) { estado.inventario = inventarioInicial(); guardar(); }
  estado.ver.semana = null; // al abrir, el menú de la semana en curso
  if (sem("compra") && fechaDia(sem("compra").inicio, 6) < fechaDia(lunesDeHoy(), 0)) estado.ver.compra = null;
  rutaPrevia = location.hash.split("/")[1];
  pintar();
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
    navigator.serviceWorker.ready.then(descargarFotos).catch(() => {});
  }
})();

/** Deja las fotos en el móvil poco a poco para verlas sin conexión (las guarda sw.js al pasar por él). */
async function descargarFotos() {
  if (navigator.connection?.saveData) return;
  const c = await caches.open("menu-semanal-fotos-1");
  const ya = new Set((await c.keys()).map((q) => new URL(q.url).pathname.split("/").pop()));
  for (const id of Object.keys(D.recetas)) {
    if (ya.has(id + ".webp")) continue;
    const q = `fotos/${id}.webp`;
    try { const res = await fetch(q); if (res.ok) await c.put(q, res); } catch { return; } // sin conexión: otro día
  }
}
