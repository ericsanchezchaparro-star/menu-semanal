// Núcleo del menú semanal: datos, coste de la compra en envases enteros, regla de cero sobras
// y búsqueda de la mejor semana. Sin dependencias; se usa igual en el navegador y en Node.

export const TOMAS = ["desayuno", "comida", "cena", "tentempie"];
export const NOMBRE_TOMA = { desayuno: "Desayuno", comida: "Comida", cena: "Cena", tentempie: "Tentempiés" };
export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
export const TIPO_DE_TOMA = { desayuno: "desayuno", comida: "principal", cena: "principal", tentempie: "tentempie" };
export const COCINAS = ["española", "mediterránea", "griega", "italiana", "mexicana", "sudamericana", "china", "japonesa", "coreana", "sudeste asiático", "india", "oriente medio", "magrebí"];
export const EQUIPO = {
  vitro: "Vitrocerámica", horno: "Horno", microondas: "Microondas", freidora: "Freidora de aire",
  batidora_mano: "Batidora de mano", batidora_pie: "Batidora de vaso", tostadora: "Tostadora",
};
export const PROHIBIDOS = ["berenjena", "alcachofa"];

// Reparto de las calorías del día entre las tomas.
const REPARTO = { desayuno: 0.22, comida: 0.33, cena: 0.28, tentempie: 0.17 };
// Lo que caduca pronto o ya está abierto: no puede sobrar.
const BOTE_GRUPOS = new Set(["condimento", "salsa", "grasa"]);
export const PERECEDERO = new Set(["fresco", "semana", "abierto"]);
// Cuánto se puede subir la cantidad de un ingrediente en una receta para gastar lo que sobra.
const FLEX_MAS = { verdura: 0.6, fruta: 0.6, lacteo: 0.6, legumbre: 0.5, salsa: 0.5, condimento: 1 };
const FLEX_MENOS = 0.25; // o bajarla, para no tener que comprar otro envase
const SEMANAS_LARGA = 3; // semanas que puede quedarse en casa algo de vida "larga" antes de contar como desperdicio

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// ---------------------------------------------------------------------------------------------
// Datos

/** Gramos útiles que trae una unidad de compra de Mercadona. */
export function gramosProducto(p) {
  if (!p) return 0;
  const u = (p.unidad_tamano || "").toLowerCase();
  if (p.tamano && (u === "kg" || u === "l")) return Math.round(p.tamano * 1000);
  const r = (p.ref || "").toLowerCase();
  if (p.precio_ref > 0 && (r === "kg" || r === "l")) return Math.round((p.precio / p.precio_ref) * 1000);
  return 0;
}

/**
 * Une catálogo, ingredientes y recetas en estructuras listas para planificar.
 * datos = { productos: {id: producto}, chino: [..], ingredientes: [..], recetas: [..] }
 * preciosChino = { id: precio } corrige los precios aproximados del súper asiático.
 */
export function prepararDatos(datos, preciosChino = {}) {
  const chino = Object.fromEntries(datos.chino.map((c) => [c.id, c]));
  const ing = {};
  for (const i of datos.ingredientes) {
    const compras = [];
    for (const o of i.opciones) {
      if (o.chino) {
        const c = chino[o.chino];
        if (!c) continue;
        compras.push({
          tienda: "chino", pid: "chino:" + c.id, nombre: c.nombre, formato: c.formato,
          precio: preciosChino[c.id] ?? c.precio, g: o.g ?? c.g, pasillo: "Súper asiático", aprox: true,
        });
      } else {
        const p = datos.productos[o.p];
        if (!p || !(p.precio > 0)) continue;
        const g = o.g ?? gramosProducto(p);
        if (!g) continue;
        compras.push({
          tienda: "mercadona", pid: o.p, nombre: p.nombre, formato: p.formato, precio: p.precio, g,
          pasillo: p.pasillo, seccion: p.seccion, pieza: p.pieza,
        });
      }
    }
    compras.sort((a, b) => a.g - b.g);
    const menor = compras.length ? compras[0].g : 0;
    ing[i.id] = {
      ...i, ce: i.ce ?? 1, compras,
      tol: Math.max(5, Math.min(40, 0.15 * menor)),
      soloChino: compras.length > 0 && compras.every((c) => c.tienda === "chino"),
      // botes que duran meses (salsas, especias, aceites): van al extra de despensa, no al presupuesto semanal
      bote: i.bote ?? (i.vida === "despensa" && BOTE_GRUPOS.has(i.grupo)),
      flex: FLEX_MAS[i.grupo] ?? 0,
    };
  }

  const recetas = {};
  for (const r of datos.recetas) {
    const n = { kcal: 0, p: 0, g: 0, hc: 0, fibra: 0 };
    let chinoNec = false, faltan = [];
    let prot = null, protG = 0;
    const grupos = new Set();
    for (const [id, g] of Object.entries(r.ing)) {
      const i = ing[id];
      if (!i || !i.compras.length) { faltan.push(id); continue; }
      const f = (g * i.ce) / 100 / 2;
      n.kcal += i.n[0] * f; n.p += i.n[1] * f; n.g += i.n[2] * f; n.hc += i.n[3] * f; n.fibra += i.n[4] * f;
      if (i.soloChino) chinoNec = true;
      grupos.add(i.grupo);
      const tp = i.proteina || (i.grupo === "legumbre" ? "legumbre" : null);
      if (tp && g > protG) { prot = tp; protG = g; }
    }
    recetas[r.id] = {
      ...r, n, chino: chinoNec, faltan, proteina: prot,
      pescado: grupos.has("pescado"), carneRoja: grupos.has("carne_roja"),
      legumbre: prot === "legumbre" || prot === "tofu",
    };
  }
  return { ing, recetas };
}

// ---------------------------------------------------------------------------------------------
// Perfil y objetivos

/** Calorías y proteína diarias por persona (Mifflin-St Jeor con déficit). */
export function objetivos(perfil) {
  const { peso, altura, edad, actividad = 1.375, deficit = 500, objetivo = 78 } = perfil;
  const bmr = 10 * peso + 6.25 * altura - 5 * edad + 5;
  const tdee = bmr * actividad;
  const kcal = Math.max(1500, Math.round((tdee - deficit) / 10) * 10);
  const proteina = Math.round(1.6 * objetivo); // 1,6 g por kg de peso objetivo
  const imc = peso / (altura / 100) ** 2;
  const sano = [18.5 * (altura / 100) ** 2, 24.9 * (altura / 100) ** 2];
  const semanas = peso > objetivo ? Math.ceil((peso - objetivo) / ((deficit * 7) / 7700)) : 0;
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, proteina, imc, sano, semanas };
}

// ---------------------------------------------------------------------------------------------
// Plan

/** Crea una semana vacía. casa[dia][toma] = raciones en casa (0, 1 o 2). */
export function semanaVacia(casa) {
  const slots = [];
  for (let d = 0; d < 7; d++)
    for (const t of TOMAS) slots.push({ dia: d, toma: t, rac: casa?.[d]?.[t] ?? 2, receta: null, fija: false });
  return { slots };
}

/**
 * Fija en la semana los platos pedidos en el recetario, repartidos por días distintos y con comidas y cenas alternas.
 * vuelta cambia el reparto, por si con el primero no cuadra. Lo que no cabe se queda sin marcar.
 */
export function colocarPedidos(plan, ids, D, vuelta = 0) {
  const slots = plan.slots.map((s) => ({ ...s }));
  const orden = [0, 3, 5, 1, 4, 6, 2].map((d) => (d + vuelta * 2) % 7);
  const usos = Array(7).fill(0); // platos principales pedidos en cada día
  let n = vuelta;
  for (const id of ids) {
    const tipo = D.recetas[id]?.tipo;
    const libres = slots.filter((s) => s.rac && !s.fija && TIPO_DE_TOMA[s.toma] === tipo);
    if (!libres.length) continue;
    const prefiere = n++ % 2 ? "cena" : "comida";
    const nota = (s) => (tipo === "principal" ? usos[s.dia] * 100 + (s.toma === prefiere ? 0 : 10) : 0) + (s.rac === 2 ? 0 : 50) + orden.indexOf(s.dia);
    const s = libres.reduce((a, b) => (nota(b) < nota(a) ? b : a));
    Object.assign(s, { receta: id, fija: true, pedido: true });
    if (tipo === "principal") usos[s.dia]++;
  }
  return { slots };
}

/** Elige la combinación de envases más barata que cubra g gramos (si es perecedero, la que menos sobra). */
function comprar(i, g) {
  if (g <= 0) return { unidades: [], total: 0, coste: 0 };
  const cs = i.compras.slice(0, 3);
  const per = PERECEDERO.has(i.vida);
  let mejor = null;
  const probar = (cuenta) => {
    let total = 0, coste = 0;
    cuenta.forEach((n, k) => { total += n * cs[k].g; coste += n * cs[k].precio; });
    if (total < g) return;
    const sobra = total - g;
    const s = (per && sobra > i.tol ? 1000 + sobra : 0) + coste + sobra * 1e-4;
    if (!mejor || s < mejor.s) mejor = { s, total, coste, unidades: cuenta.map((n, k) => ({ c: cs[k], n })).filter((u) => u.n) };
  };
  const max0 = Math.ceil(g / cs[0].g);
  for (let a = 0; a <= max0; a++) {
    if (cs.length === 1) { probar([a]); continue; }
    const resto1 = Math.max(0, g - a * cs[0].g);
    const max1 = Math.ceil(resto1 / cs[1].g);
    for (let b = 0; b <= max1; b++) {
      if (cs.length === 2) { probar([a, b]); continue; }
      const resto2 = Math.max(0, resto1 - b * cs[1].g);
      probar([a, b, Math.ceil(resto2 / cs[2].g)]);
    }
  }
  return mejor;
}

/** Igual, pero sin pasar de gmax: la mayor cantidad comprable entre gmin y gmax. */
function comprarComoMucho(i, gmin, gmax) {
  const cs = i.compras.slice(0, 2);
  let mejor = null;
  const max0 = Math.floor(gmax / cs[0].g);
  for (let a = 0; a <= max0; a++) {
    const max1 = cs[1] ? Math.floor((gmax - a * cs[0].g) / cs[1].g) : 0;
    for (let b = 0; b <= max1; b++) {
      const total = a * cs[0].g + b * (cs[1]?.g || 0);
      if (total < gmin || total <= 0) continue;
      const coste = a * cs[0].precio + b * (cs[1]?.precio || 0);
      if (!mejor || total > mejor.total || (total === mejor.total && coste < mejor.coste))
        mejor = { total, coste, unidades: [{ c: cs[0], n: a }, { c: cs[1], n: b }].filter((u) => u.c && u.n) };
    }
  }
  return mejor;
}

/**
 * Calcula todo lo que se deriva de un plan: lista de la compra, coste, sobras, ajustes de cantidades
 * para no tirar nada, lo que pasa al inventario y la nutrición de cada día.
 * ctx = { D, inventario, obj }
 */
export function evaluar(plan, ctx) {
  const { D, inventario = {} } = ctx;
  const nec = {}, usos = {};
  plan.slots.forEach((s, k) => {
    if (!s.receta || !s.rac) return;
    const r = D.recetas[s.receta];
    for (const [id, g] of Object.entries(r.ing)) {
      const q = (g * s.rac) / 2;
      nec[id] = (nec[id] || 0) + q;
      (usos[id] ||= []).push({ k, g: q });
    }
  });

  const ajustes = {}; // ajustes[k][id] = gramos de más (+) o de menos (-) en ese hueco
  const compra = [], sobrasInv = {}, edadInv = {}, tirar = [], congelar = [];
  const edad = ctx.edad || {};
  let coste = 0, extra = 0, desperdicio = 0;

  for (const [id, g] of Object.entries(nec)) {
    const i = D.ing[id];
    const tengo = inventario[id] || 0;
    const falta = Math.max(0, g - tengo);
    let c = comprar(i, falta);
    let sobra = tengo + c.total - g;

    if (PERECEDERO.has(i.vida) && sobra > i.tol && i.flex > 0) {
      const usado = usos[id].reduce((a, u) => a + u.g, 0);
      // 1) subir cantidades en las recetas que ya lo usan
      if (sobra <= usado * i.flex) {
        const f = sobra / usado;
        for (const u of usos[id]) (ajustes[u.k] ||= {})[id] = u.g * f;
        sobra = 0;
      } else {
        // 2) bajar cantidades para comprar un envase menos
        const alt = comprarComoMucho(i, Math.max(0, usado * (1 - FLEX_MENOS) - tengo), falta);
        if (alt && alt.total + tengo < g) {
          const f = (alt.total + tengo - g) / usado; // negativo
          for (const u of usos[id]) (ajustes[u.k] ||= {})[id] = u.g * f;
          c = alt;
          sobra = 0;
        }
      }
    }

    for (const u of c.unidades) {
      compra.push({ id, nombre: i.nombre, ...u.c, n: u.n, total: u.n * u.c.precio, bote: !!i.bote });
      if (i.bote) extra += u.n * u.c.precio; else coste += u.n * u.c.precio;
    }
    // lo que dura semanas (huevos, fruta de larga duración...) no puede pasar más de SEMANAS_LARGA en casa
    const viejo = i.vida === "larga" && (edad[id] || 0) >= SEMANAS_LARGA ? Math.max(0, tengo - g) : 0;
    if (viejo > i.tol) { desperdicio += viejo; tirar.push({ id, g: viejo, caduca: true }); }
    if (viejo) sobra -= viejo;
    if (sobra > 0.5) {
      if (PERECEDERO.has(i.vida)) {
        if (sobra > i.tol) { desperdicio += sobra; tirar.push({ id, g: sobra }); }
      } else {
        sobrasInv[id] = sobra;
        edadInv[id] = c.total > 0 && sobra <= c.total ? 0 : (edad[id] || 0) + 1;
        if (i.vida === "congelable") congelar.push({ id, g: sobra });
      }
    }
  }
  // lo que había en el inventario y no se usa sigue ahí (o caduca)
  for (const [id, g] of Object.entries(inventario)) {
    if (id in nec || !(g > 0) || !D.ing[id]) continue;
    const i = D.ing[id];
    if ((PERECEDERO.has(i.vida) || (i.vida === "larga" && (edad[id] || 0) >= SEMANAS_LARGA)) && g > i.tol) {
      desperdicio += g; tirar.push({ id, g, caduca: true });
    } else { sobrasInv[id] = g; edadInv[id] = (edad[id] || 0) + 1; }
  }

  // nutrición por día y persona
  const dias = [];
  for (let d = 0; d < 7; d++) dias.push({ kcal: 0, p: 0, g: 0, hc: 0, fibra: 0, objetivo: 0, objP: 0, tomas: 0 });
  plan.slots.forEach((s, k) => {
    if (!s.rac) return;
    const dia = dias[s.dia];
    const obj = ctx.obj || { kcal: 2050, proteina: 140 };
    dia.objetivo += REPARTO[s.toma] * obj.kcal;
    dia.objP += REPARTO[s.toma] * obj.proteina;
    dia.tomas++;
    if (!s.receta) return;
    const r = D.recetas[s.receta];
    dia.kcal += r.n.kcal; dia.p += r.n.p; dia.g += r.n.g; dia.hc += r.n.hc; dia.fibra += r.n.fibra;
    for (const [id, dg] of Object.entries(ajustes[k] || {})) {
      const i = D.ing[id];
      const f = (dg * i.ce) / 100 / s.rac;
      dia.kcal += i.n[0] * f; dia.p += i.n[1] * f; dia.g += i.n[2] * f; dia.hc += i.n[3] * f; dia.fibra += i.n[4] * f;
    }
  });

  const tiendas = [...new Set(compra.map((c) => c.tienda))];
  // comidas y cenas no se repiten en la semana (desayunos y tentempiés sí pueden)
  const vistas = new Set();
  let repetidos = 0;
  for (const s of plan.slots) {
    if (!s.receta || !s.rac || D.recetas[s.receta].tipo !== "principal") continue;
    if (vistas.has(s.receta)) repetidos++; else vistas.add(s.receta);
  }
  return { coste, extra, repetidos, compra, desperdicio, tirar, congelar, sobrasInv, edadInv, ajustes, dias, tiendas };
}

/** Penalización total de un plan ya evaluado (menos es mejor). */
export function puntuar(plan, ev, ctx) {
  const { D, presupuesto = Infinity } = ctx;
  let s = 0;
  const topeExtra = ctx.extra ?? Infinity;
  if (ctx.modo === "barato") s += ev.coste * 100 + ev.extra * 20; // fase de búsqueda de la semana más barata
  else if (ev.coste > presupuesto) s += 1000 + (ev.coste - presupuesto) * 100;
  if (ev.extra > topeExtra) s += 1000 + (ev.extra - topeExtra) * 100;
  if (ctx.construyendo) s += ev.desperdicio * 0.3; // a medio construir, lo abierto aún puede gastarse
  else if (ev.desperdicio > 0) s += (ctx.modo === "barato" ? 3000 : 300) + ev.desperdicio * 5;
  const incompleto = new Set();
  for (const x of plan.slots) if (x.rac && !x.receta) incompleto.add(x.dia);
  if (incompleto.size && !ctx.construyendo) s += 5000;

  for (const [di, d] of ev.dias.entries()) {
    if (!d.tomas || !d.objetivo || incompleto.has(di)) continue;
    const dev = (d.kcal - d.objetivo) / d.objetivo;
    s += dev * dev * 600 + (Math.abs(dev) > 0.1 ? 60 + (Math.abs(dev) - 0.1) * 600 : 0);
    if (d.p < d.objP) s += ((d.objP - d.p) / d.objP) * 40;
  }

  const vistos = {}, cocinaDia = {};
  let pescado = 0, legumbre = 0, roja = 0, principales = 0, prevProt = null;
  for (const x of plan.slots) {
    if (!x.receta || !x.rac) { if (TIPO_DE_TOMA[x.toma] === "principal") prevProt = null; continue; }
    const r = D.recetas[x.receta];
    vistos[x.receta] = (vistos[x.receta] || 0) + 1;
    if (r.tipo === "principal") {
      principales++;
      if (vistos[x.receta] > 1) s += ctx.construyendo ? 40 : 2000; // regla dura: ver cumple()
      if (r.pescado) pescado++;
      if (r.legumbre) legumbre++;
      if (r.carneRoja) roja++;
      const cd = (cocinaDia[x.dia] ||= new Set());
      if (cd.has(r.cocina)) s += 3;
      cd.add(r.cocina);
      if (prevProt && r.proteina === prevProt) s += 4;
      prevProt = r.proteina;
    } else if (vistos[x.receta] > 1) s += vistos[x.receta] > 2 ? 6 : 3;
  }
  // variedad de cocinas: repartir comidas y cenas entre los tipos elegidos
  if (principales) {
    const porCocina = {};
    for (const x of plan.slots) if (x.receta && x.rac && D.recetas[x.receta].tipo === "principal") porCocina[D.recetas[x.receta].cocina] = (porCocina[D.recetas[x.receta].cocina] || 0) + 1;
    const k = Math.max(1, ctx.aj?.cocinas?.length || COCINAS.length);
    const tope = Math.max(2, Math.ceil(principales / k) + 1);
    for (const n of Object.values(porCocina)) if (n > tope) s += (n - tope) * 10;
    s += Math.max(0, Math.min(k, Math.ceil(principales / 2)) - Object.keys(porCocina).length) * 12;
  }
  const minimo = (n) => Math.min(n, Math.floor(principales / 5));
  s += Math.max(0, minimo(2) - pescado) * 10;
  s += Math.max(0, minimo(2) - legumbre) * 8;
  s += Math.max(0, roja - Math.max(1, Math.ceil(principales / 4))) * 6;
  if (ev.tiendas.includes("chino")) s += 6; // mejor comprar en un solo sitio
  s += ev.coste * 0.4 + ev.extra * 0.15; // si sobra presupuesto, mejor ahorrar; los botes duran meses
  return s;
}

/** Recetas que pueden ir en una toma según los ajustes. */
export function candidatas(D, toma, aj) {
  const tipo = TIPO_DE_TOMA[toma];
  const recientes = new Set(aj.recientes || []); // comidas y cenas de las semanas anteriores: no se repiten
  return Object.values(D.recetas).filter((r) =>
    r.tipo === tipo &&
    (tipo !== "principal" || !recientes.has(r.id)) &&
    !r.faltan.length &&
    !(aj.vetadas || []).includes(r.id) &&
    (aj.chino !== false || !r.chino) &&
    (aj.dificultad !== "facil" || r.dificultad === "facil") &&
    (tipo !== "principal" || !aj.cocinas?.length || aj.cocinas.includes(r.cocina)) &&
    r.equipo.every((e) => !aj.equipo || aj.equipo.includes(e))
  ).map((r) => r.id);
}

/** Generador pseudoaleatorio reproducible. */
export function azar(semilla = Date.now()) {
  let a = semilla >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Busca el mejor plan (recocido simulado con varios reinicios). Respeta los huecos fijos.
 * opciones: { iter, reinicios, semilla }
 */
export function optimizar(planBase, ctx, opciones = {}) {
  const { iter = 2000, reinicios = 4, semilla = Date.now() } = opciones;
  const rnd = azar(semilla);
  const libres = [];
  planBase.slots.forEach((s, k) => { if (s.rac && !s.fija) libres.push(k); });
  const cand = {};
  for (const t of TOMAS) cand[t] = candidatas(ctx.D, t, ctx.aj || {});

  const coger = (a) => a[Math.floor(rnd() * a.length)];
  const valorar = (p) => { const ev = evaluar(p, ctx); return { ev, s: puntuar(p, ev, ctx) }; };
  let mejor = null;

  for (let r = 0; r < reinicios; r++) {
    let p = { slots: planBase.slots.map((s) => ({ ...s })) };
    for (const s of p.slots) if (!s.rac && !s.fija) s.receta = null;
    const conservar = r === 0 && libres.every((k) => p.slots[k].receta);
    if (!conservar) p = construir(p, libres, cand, ctx, rnd);
    let act = valorar(p);
    let mejorR = null;
    let T = opciones.T0 ?? 40;
    const enfriar = Math.pow((opciones.T1 ?? 0.3) / T, 1 / iter);
    for (let it = 0; it < iter && libres.length; it++, T *= enfriar) {
      const k = coger(libres);
      const s = p.slots[k];
      const antes = s.receta;
      let k2 = null, antes2 = null;
      if (rnd() < 0.25) {
        // intercambio entre dos huecos del mismo tipo
        const mismos = libres.filter((j) => j !== k && TIPO_DE_TOMA[p.slots[j].toma] === TIPO_DE_TOMA[s.toma]);
        if (mismos.length) {
          k2 = coger(mismos); antes2 = p.slots[k2].receta;
          p.slots[k2].receta = antes; s.receta = antes2;
        }
      }
      if (k2 === null) {
        const c = cand[s.toma];
        if (!c.length) continue;
        if (TIPO_DE_TOMA[s.toma] === "principal") {
          const usadas = principalesEnUso(p, k);
          const libresC = c.filter((id) => !usadas.has(id));
          if (!libresC.length) continue;
          s.receta = coger(libresC);
        } else s.receta = coger(c);
      }
      const nuevo = valorar(p);
      if (nuevo.s <= act.s || rnd() < Math.exp((act.s - nuevo.s) / T)) act = nuevo;
      else { s.receta = antes; if (k2 !== null) p.slots[k2].receta = antes2; }
      if (!mejorR || act.s < mejorR.s) mejorR = { s: act.s, ev: act.ev, plan: { slots: p.slots.map((x) => ({ ...x })) } };
    }
    if (!mejorR || act.s < mejorR.s) mejorR = { s: act.s, ev: act.ev, plan: { slots: p.slots.map((x) => ({ ...x })) } };
    mejorR = pulir(mejorR, libres, cand, ctx, valorar);
    if (!mejor || mejorR.s < mejor.s) mejor = mejorR;
    opciones.progreso?.((r + 1) / reinicios);
  }
  if (!mejor) { const ev = evaluar(planBase, ctx); mejor = { s: puntuar(planBase, ev, ctx), ev, plan: planBase }; }
  return mejor;
}

/** Comidas y cenas ya puestas en otros huecos (no se repiten en la semana). */
function principalesEnUso(p, k) {
  const u = new Set();
  p.slots.forEach((x, j) => { if (j !== k && x.receta && x.rac && TIPO_DE_TOMA[x.toma] === "principal") u.add(x.receta); });
  return u;
}

/**
 * Construcción voraz con azar: rellena los huecos libres en orden aleatorio eligiendo, en cada uno,
 * una de las 3 recetas que menos empeoran el plan (contando lo que ya está comprado).
 */
function construir(plan, libres, cand, ctx, rnd) {
  const p = { slots: plan.slots.map((x) => ({ ...x })) };
  for (const k of libres) p.slots[k].receta = null;
  const orden = [...libres].sort(() => rnd() - 0.5);
  const cc = { ...ctx, construyendo: true };
  for (const k of orden) {
    const s = p.slots[k];
    const notas = [];
    const usadas = TIPO_DE_TOMA[s.toma] === "principal" ? principalesEnUso(p, k) : null;
    for (const id of cand[s.toma]) {
      if (usadas?.has(id)) continue;
      s.receta = id;
      notas.push({ id, v: puntuar(p, evaluar(p, cc), cc) });
    }
    notas.sort((a, b) => a.v - b.v);
    s.receta = notas.length ? notas[Math.floor(rnd() * Math.min(3, notas.length))].id : null;
  }
  return p;
}

/**
 * Planifica la semana respetando las reglas duras. Si la búsqueda normal no cabe en el presupuesto,
 * busca primero la semana más barata sin sobras y, si cabe, la mejora desde ahí sin salirse.
 * Devuelve { plan, ev, s, ok, minimo } — minimo es el coste más bajo encontrado cuando no cabe.
 */
export function planificar(planBase, ctx, opciones = {}) {
  const semilla = opciones.semilla ?? Date.now();
  const r = optimizar(planBase, ctx, { ...opciones, semilla });
  if (cumple(r.ev, ctx)) return { ...r, ok: true };
  // semana más barata sin sobras; si la primera búsqueda se atasca en sobras, se reintenta con otra semilla
  let barato = null;
  for (let intento = 0; intento < 3; intento++) {
    const b = optimizar(planBase, { ...ctx, modo: "barato" }, { iter: 3000, reinicios: 4, semilla: semilla + 1 + intento * 97 });
    b.s = puntuar(b.plan, b.ev, ctx);
    const valido = (x) => x.ev.desperdicio === 0 && x.ev.repetidos === 0;
    if (!barato || (valido(b) && !valido(barato)) || (valido(b) === valido(barato) && b.ev.coste + b.ev.extra < barato.ev.coste + barato.ev.extra)) barato = b;
    if (cumple(barato.ev, ctx) || (valido(barato) && barato.ev.coste > (ctx.presupuesto ?? Infinity) * 1.08)) break;
  }
  if (!cumple(barato.ev, ctx)) return { ...barato, ok: false, minimo: barato.ev.coste, minimoExtra: barato.ev.extra };
  const fijas = { slots: barato.plan.slots.map((x) => ({ ...x })) };
  const mejora = optimizar(fijas, ctx, { iter: 2500, reinicios: 1, semilla: semilla + 2 });
  const mejor = cumple(mejora.ev, ctx) && mejora.s <= barato.s ? mejora : barato;
  return { ...mejor, ok: true };
}

/**
 * Planifica con platos pedidos: prueba repartos distintos y se queda con el que cumple y menos se sale de las calorías.
 * Sin pedidos es lo mismo que planificar().
 */
export function planificarConPedidos(base, pedidos, ctx, opciones = {}) {
  if (!pedidos?.length) return planificar(base, ctx, opciones);
  const fuera = (ev) => ev.dias.reduce((a, d) => a + (d.tomas ? Math.max(0, Math.abs(d.kcal - d.objetivo) / d.objetivo - 0.1) : 0), 0);
  let mejor = null;
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    const r = planificar(colocarPedidos(base, pedidos, ctx.D, vuelta), ctx, opciones);
    if (!mejor || (r.ok && !mejor.ok) || (r.ok === mejor.ok && (r.ok ? fuera(r.ev) < fuera(mejor.ev) : r.minimo < mejor.minimo))) mejor = r;
    if (mejor.ok && fuera(mejor.ev) === 0) break;
  }
  return mejor;
}

/** Descenso local: prueba cada receta en cada hueco libre y se queda con cualquier mejora, hasta que no haya. */
function pulir(mejor, libres, cand, ctx, valorar, rondas = 4) {
  const p = { slots: mejor.plan.slots.map((x) => ({ ...x })) };
  let act = { s: mejor.s, ev: mejor.ev };
  for (let r = 0; r < rondas; r++) {
    let mejoro = false;
    for (const k of libres) {
      const s = p.slots[k];
      let elegido = s.receta;
      const usadas = TIPO_DE_TOMA[s.toma] === "principal" ? principalesEnUso(p, k) : null;
      for (const id of cand[s.toma]) {
        if (id === elegido || usadas?.has(id)) continue;
        s.receta = id;
        const v = valorar(p);
        if (v.s < act.s - 1e-9) { act = v; elegido = id; mejoro = true; }
      }
      s.receta = elegido;
    }
    if (!mejoro) break;
  }
  return { s: act.s, ev: act.ev, plan: p };
}

/** ¿Cumple las reglas duras? (presupuesto y cero sobras) */
export function cumple(ev, ctx) {
  return ev.coste <= (ctx.presupuesto ?? Infinity) + 1e-9 && ev.extra <= (ctx.extra ?? Infinity) + 1e-9 && ev.desperdicio === 0 && ev.repetidos === 0;
}

/**
 * Alternativas para cambiar el plato del hueco k. Primero las que encajan tal cual;
 * si hay pocas, prueba reajustando otros platos no fijados y lo indica.
 */
/** Calorías de cada día dentro de ±10 % (o no peor que antes, si ya se salía). */
function kcalBien(ev, antes) {
  return ev.dias.every((d, i) => {
    if (!d.tomas || !d.objetivo) return true;
    const dev = Math.abs(d.kcal - d.objetivo) / d.objetivo;
    const dev0 = antes ? Math.abs(antes.dias[i].kcal - antes.dias[i].objetivo) / (antes.dias[i].objetivo || 1) : 0;
    return dev <= Math.max(0.1, dev0) + 1e-9;
  });
}

export function alternativas(plan, k, ctx, max = 5) {
  const s = plan.slots[k];
  const actual = s.receta;
  // si el plan actual ya no cabe en el presupuesto, al menos no encarecerlo
  const evActual = evaluar(plan, ctx);
  const c2 = { ...ctx, presupuesto: Math.max(ctx.presupuesto ?? Infinity, evActual.coste), extra: Math.max(ctx.extra ?? Infinity, evActual.extra) };
  ctx = c2;
  const lista = [];
  for (const id of candidatas(ctx.D, s.toma, ctx.aj || {})) {
    if (id === actual) continue;
    const p = { slots: plan.slots.map((x, j) => (j === k ? { ...x, receta: id } : x)) };
    const ev = evaluar(p, ctx);
    lista.push({ id, ev, s: puntuar(p, ev, ctx), ok: cumple(ev, ctx) && kcalBien(ev, evActual), plan: p, cambios: [] });
  }
  lista.sort((a, b) => (b.ok - a.ok) || a.s - b.s);
  const buenas = lista.filter((a) => a.ok).slice(0, max);
  if (buenas.length >= 3) return buenas;
  // reajuste: con la nueva receta puesta, cambia como mucho otros 2 platos no fijados
  const cand = {};
  for (const t of TOMAS) cand[t] = candidatas(ctx.D, t, ctx.aj || {});
  const otros = plan.slots.map((x, j) => j).filter((j) => j !== k && plan.slots[j].rac && !plan.slots[j].fija);
  const extra = [];
  for (const a of lista.filter((x) => !x.ok).slice(0, 5)) {
    let p = a.plan, cambios = [], hecho = null;
    for (let paso = 0; paso < 2 && !hecho; paso++) {
      let mejor = null;
      for (const j of otros) {
        if (cambios.includes(j)) continue;
        for (const id of cand[p.slots[j].toma]) {
          if (id === p.slots[j].receta) continue;
          const q = { slots: p.slots.map((x, i) => (i === j ? { ...x, receta: id } : x)) };
          const ev = evaluar(q, ctx);
          const v = { j, q, ev, s: puntuar(q, ev, ctx), ok: cumple(ev, ctx) && kcalBien(ev, evActual) };
          if (!mejor || (v.ok && !mejor.ok) || (v.ok === mejor.ok && v.s < mejor.s)) mejor = v;
        }
      }
      if (!mejor) break;
      p = mejor.q; cambios = [...cambios, mejor.j];
      if (mejor.ok) hecho = mejor;
    }
    if (hecho) extra.push({ id: a.id, ev: hecho.ev, s: hecho.s, ok: true, plan: p, cambios });
    if (buenas.length + extra.length >= max) break;
  }
  return [...buenas, ...extra].slice(0, max);
}

/** Comprueba que ninguna receta contiene ingredientes prohibidos. */
export function contieneProhibido(texto) {
  const t = norm(texto);
  return PROHIBIDOS.find((p) => t.includes(p)) || null;
}
