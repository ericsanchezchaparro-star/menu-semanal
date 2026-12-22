# Menú semanal

App web instalable (PWA) para planificar el menú de la semana de dos personas que quieren adelgazar y para hacer la compra en Mercadona sin pasarse del presupuesto ni tirar comida.

## Qué hace

- **Planifica** desayuno, comida, cena y tentempiés para los 7 días con unas 2070 kcal y 125 g de proteína al día por persona (Mifflin-St Jeor menos 500 kcal; se cambia en Ajustes).
- **Respeta el presupuesto.** Nunca muestra una semana que lo supere. Si no llega, dice cuál es el mínimo posible y propone qué cambiar. Los botes que duran meses (salsas, especias, aceites; gochujang, miso, comino…) van aparte, a un extra de despensa con su propio tope (15 € por defecto).
- **No tira comida.** Compra envases enteros y reparte cada envase de producto perecedero entre las recetas de la semana. Si hace falta, ajusta un poco las cantidades. Lo que se puede congelar o dura más pasa a «En casa» y se usa la semana siguiente.
- **Comidas fuera de casa.** Hay una cuadrícula de días y comidas con 2, 1 o 0 personas. Lo que se marca fuera no se planifica ni se compra.
- **Guarda cada semana por separado.** Planificar una semana nueva no borra las anteriores: cada una conserva su menú, su lista de la compra marcada y lo que había en casa (se guardan las 8 últimas). El menú y la compra eligen semana de forma independiente. Si se cambia una semana, lo que sobra se recalcula en las siguientes.
- **Recetario** con todos los platos, organizado por cocina y con foto. «Añadir al próximo menú semanal» hace que ese plato entre seguro en el siguiente menú que se genere.
- **Permite cambiar un plato** por alternativas que siguen cumpliendo el presupuesto y el desperdicio cero. «No me gusta» lo veta para siempre.
- **Lista de la compra** por tienda y pasillo, con casillas que se guardan en el móvil. Funciona sin conexión.
- **Cocinas:** española, mediterránea, griega, italiana, mexicana, sudamericana, china, japonesa, coreana, del sudeste asiático, india, de Oriente Medio y magrebí (marroquí y argelina). Las recetas son de dificultad fácil o media y solo usan horno, microondas, freidora de aire, batidoras, tostadora y vitrocerámica. Ninguna lleva berenjena ni alcachofa.
- **Súper asiático** opcional para gochujang, miso, salsa de pescado y similares, con precios aproximados que se pueden editar.

## Uso

Se necesita Node 18 o superior.

```sh
npm run descargar   # descarga los precios de Mercadona en data/mercadona.json (unos minutos)
npm run datos       # valida recetas e ingredientes y genera app/datos.json
npm run probar      # 50 semanas de prueba en paralelo: presupuesto, desperdicio, calorías, vetos, platos pedidos…
npm run servir      # http://127.0.0.1:8080/
```

## Estructura

- `data/ingredientes.json`: cada ingrediente con su producto de Mercadona o del súper asiático, su vida útil y sus nutrientes por 100 g.
- `data/recetas.json`: las recetas, con gramos para 2 raciones.
- `data/fotos.json` y `app/fotos/`: una foto por receta (480×360, WebP) con su autor, licencia y enlace. Son orientativas, de Wikimedia Commons, con licencia CC BY, CC BY-SA, CC0 o dominio público. Al cambiar alguna, sube el número de `menu-semanal-fotos-1` en `app/sw.js` y `app/app.js`.
- `app/planificador.js`: coste por envases enteros, sobras e inventario, nutrición y búsqueda (construcción voraz aleatoria, recocido simulado y mejora local).
- `app/trabajador.js`: ejecuta el planificador en un Web Worker para no bloquear la pantalla.
- `app/app.js`, `app.css`, `index.html`: la interfaz.
- `app/sw.js`: caché sin conexión. Sube `VERSION` al publicar cambios.

Los precios son los de la tienda online de Mercadona (almacén `mad1`) a la fecha de la descarga. Las calorías son aproximadas y no sustituyen el consejo de un profesional.
