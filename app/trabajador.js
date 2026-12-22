// Hace las búsquedas pesadas fuera del hilo de la interfaz.
import { prepararDatos, planificarConPedidos, alternativas, evaluar } from "./planificador.js";

let datos = null;
let cache = { clave: null, D: null };

async function D(preciosChino) {
  if (!datos) datos = await (await fetch("datos.json")).json();
  const clave = JSON.stringify(preciosChino || {});
  if (cache.clave !== clave) cache = { clave, D: prepararDatos(datos, preciosChino) };
  return cache.D;
}

self.onmessage = async (e) => {
  const { id, tipo, ctx, plan, k, opciones } = e.data;
  try {
    const c = { ...ctx, D: await D(ctx.preciosChino) };
    let res;
    if (tipo === "planificar") {
      res = planificarConPedidos(plan, e.data.pedidos, c, { ...opciones, progreso: (p) => self.postMessage({ id, progreso: p }) });
      res = { plan: res.plan, ev: res.ev, ok: res.ok, minimo: res.minimo, minimoExtra: res.minimoExtra };
    } else if (tipo === "alternativas") {
      res = alternativas(plan, k, c, 5).map((a) => ({ id: a.id, plan: a.plan, cambios: a.cambios, coste: a.ev.coste + a.ev.extra }));
    } else if (tipo === "evaluar") {
      res = evaluar(plan, c);
    }
    self.postMessage({ id, res });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
