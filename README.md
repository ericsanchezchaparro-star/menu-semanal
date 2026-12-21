# Menú semanal

App web instalable (PWA) para planificar el menú de la semana de dos personas que quieren adelgazar y para hacer la compra en Mercadona sin pasarse del presupuesto ni tirar comida.

## Qué hace

- **Planifica** desayuno, comida, cena y tentempiés para los 7 días con unas 2070 kcal y 125 g de proteína al día por persona (Mifflin-St Jeor menos 500 kcal; se cambia en Ajustes).
- **Respeta el presupuesto.** Nunca muestra una semana que lo supere. Si no llega, dice cuál es el mínimo posible y propone qué cambiar. Los botes que duran meses (salsas, especias, aceites; gochujang, miso, comino…) van aparte, a un extra de despensa con su propio tope (15 € por defecto).
- **No tira comida.** Compra envases enteros y reparte cada envase de producto perecedero entre las recetas de la semana. Si hace falta, ajusta un poco las cantidades. Lo que se puede congelar o dura más pasa a «En casa» y se usa la semana siguiente.
- **Comidas fuera de casa.** Hay una cuadrícula de días y comidas con 2, 1 o 0 personas. Lo que se marca fuera no se planifica ni se compra.
- **Permite cambiar un plato** por alternativas que siguen cumpliendo el presupuesto y el desperdicio cero. «No me gusta» lo veta para siempre.
- **Lista de la compra** por tienda y pasillo, con casillas que se guardan en el móvil. Funciona sin conexión.
- **Cocinas:** española, mediterránea, griega, italiana, mexicana, sudamericana, china, japonesa, coreana, del sudeste asiático, india, de Oriente Medio y magrebí (marroquí y argelina). Las recetas son de dificultad fácil o media y solo usan horno, microondas, freidora de aire, batidoras, tostadora y vitrocerámica. Ninguna lleva berenjena ni alcachofa.
- **Súper asiático** opcional para gochujang, miso, salsa de pescado y similares, con precios aproximados que se pueden editar.

## Uso

Se necesita Node 18 o superior.

```sh
npm run descargar   # descarga los precios de Mercadona en data/mercadona.json (unos minutos)
npm run datos       # valida recetas e ingredientes y genera app/datos.json
npm run probar      # 50 semanas de prueba: presupuesto, desperdicio, calorías, vetos…
npm run servir      # http://127.0.0.1:8080/
```

## Estructura

- `data/ingredientes.json`: cada ingrediente con su producto de Mercadona o del súper asiático, su vida útil y sus nutrientes por 100 g.
- `data/recetas.json`: las recetas, con gramos para 2 raciones.
- `app/planificador.js`: coste por envases enteros, sobras e inventario, nutrición y búsqueda (construcción voraz aleatoria, recocido simulado y mejora local).
- `app/trabajador.js`: ejecuta el planificador en un Web Worker para no bloquear la pantalla.
- `app/app.js`, `app.css`, `index.html`: la interfaz.
- `app/sw.js`: caché sin conexión. Sube `VERSION` al publicar cambios.

Los precios son los de la tienda online de Mercadona (almacén `mad1`) a la fecha de la descarga. Las calorías son aproximadas y no sustituyen el consejo de un profesional.
