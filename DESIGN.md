---
name: Menú semanal
description: Menú sano para dos y lista de la compra, con el dinero rotulado como en un puesto de mercado.
colors:
  verde-toldo: "#1f3d34"
  verde-toldo-2: "#2a5145"
  verde-claro: "#c9dcd3"
  suelo: "#f3f5f1"
  papel: "#ffffff"
  tinta: "#141a17"
  tinta-2: "#46544c"
  tinta-3: "#6a7770"
  linea: "#d6ded9"
  linea-2: "#b8c4bd"
  amarillo-precio: "#ffe14d"
  coral: "#ff7a59"
  coral-suave: "#ffe6de"
  coral-tinta: "#8f2c12"
  verde-bien: "#1f7a4d"
typography:
  cifra-cartel:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "4rem"
    fontWeight: 800
    lineHeight: 0.85
    letterSpacing: "-0.01em"
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1
  title:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.1
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  plato:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.3
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    letterSpacing: "0.06em"
rounded:
  cartel: "2px"
  control: "3px"
  radio: "4px"
  hoja: "10px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "24px"
  s6: "32px"
  s7: "48px"
components:
  boton:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.radio}"
    padding: "0 16px"
    height: "44px"
  boton-hover:
    backgroundColor: "{colors.suelo}"
  boton-primario:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.suelo}"
    rounded: "{rounded.radio}"
    padding: "0 16px"
    height: "44px"
  boton-claro:
    backgroundColor: "transparent"
    textColor: "{colors.suelo}"
    rounded: "{rounded.radio}"
    padding: "0 16px"
    height: "44px"
  boton-claro-hover:
    backgroundColor: "{colors.verde-toldo-2}"
  cartel:
    backgroundColor: "{colors.amarillo-precio}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.cartel}"
    padding: "24px 16px 16px"
  etiqueta-precio:
    backgroundColor: "{colors.amarillo-precio}"
    textColor: "{colors.tinta}"
    typography: "{typography.title}"
    rounded: "{rounded.cartel}"
    padding: "5px 7px 4px"
  etiqueta-precio-baja:
    backgroundColor: "{colors.verde-claro}"
    textColor: "{colors.tinta}"
  nota:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.radio}"
    padding: "12px 16px"
  nota-atencion:
    backgroundColor: "{colors.coral-suave}"
    textColor: "{colors.tinta}"
  imposible:
    backgroundColor: "{colors.coral}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.cartel}"
    padding: "24px 16px"
  entrada:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.radio}"
    padding: "0 12px"
    height: "48px"
  chip:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "40px"
  chip-activo:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.suelo}"
  chip-persona:
    backgroundColor: "{colors.verde-claro}"
    textColor: "{colors.verde-toldo}"
    rounded: "{rounded.cartel}"
    padding: "1px 6px 1px 3px"
  cabecera:
    backgroundColor: "{colors.verde-toldo}"
    textColor: "{colors.suelo}"
    padding: "24px 16px"
  pestanas:
    backgroundColor: "{colors.verde-toldo}"
    textColor: "{colors.verde-claro}"
    height: "64px"
  pestanas-activa:
    textColor: "{colors.suelo}"
---

# Design System: Menú semanal

## Overview

**Creative North Star: "Cartel de mercado"**

El dinero se lee como en un puesto de mercado. Cada coste es un cartelito amarillo clavado con chincheta y el presupuesto de la semana es el cartel principal, con cifras gruesas de rotulador en letra condensada. El resto de la app es el puesto: un toldo verde oscuro arriba y abajo, un suelo pálido y frío, tinta casi negra, filetes gruesos de tinta separando días y secciones, esquinas casi rectas. Cada plato lleva su foto, recta y sin adornos, como género expuesto en el puesto; no hay degradados ni tarjetas redondeadas de recetario.

La densidad es de lista de trabajo: filas de 60 a 64 px, separadas por líneas finas, que se leen de un vistazo en el móvil con una mano. La jerarquía la llevan los rótulos condensados en mayúsculas y los filetes de 3 px, no las cajas. Solo el cartel y las etiquetas de precio salen del plano: están giradas un grado, con sombra suave, como papel clavado sobre el mostrador. Es una app de un solo usuario, solo móvil (columna máxima de 600 px), en español.

**Key Characteristics:**
- Toldo verde oscuro (cabecera y barra de pestañas) enmarcando un suelo claro.
- Amarillo fluorescente reservado al dinero; coral reservado a lo que pide atención.
- Cifras y rótulos en Barlow Condensed autoalojada; texto corrido en la fuente del sistema.
- Filetes de tinta de 3 px bajo cada cabecera de sección; líneas de 1 px entre filas.
- Esquinas de 2 a 4 px; nada redondeado salvo la hoja inferior y el interruptor.
- Firma: el cartel de precio amarillo, girado y clavado con chincheta.

## Colors

Un puesto de mercado: lona verde, suelo pálido, tinta negra, y dos colores fluorescentes de rotulación que significan algo concreto.

### Primary
- **Amarillo cartel de precio** (amarillo-precio): el fondo del cartel de presupuesto, de cada etiqueta de precio de la lista de la compra y de la diferencia de coste al cambiar un plato. Es también el cartel del icono de la app. No aparece en ningún otro sitio.

### Secondary
- **Coral de aviso** (coral): borde de las notas de atención (congelar al volver de la compra, sobraría comida, ha cambiado quién come en casa) y fondo pleno del aviso «imposible» cuando el presupuesto no alcanza. En el icono, la chincheta.
- **Coral suave** (coral-suave): fondo de las notas de atención.
- **Coral tinta** (coral-tinta): texto e iconos de atención sobre fondo claro: kcal fuera de rango, ajustes a la baja, alimentos que caducan, «también en otro día».

### Tertiary
- **Verde toldo** (verde-toldo): cabecera, barra de pestañas, fondo de `html`, color del tema, anillo de foco sobre fondo claro, números de pasos, chincheta del cartel, interruptor activo.
- **Verde toldo 2** (verde-toldo-2): hover de los botones sobre el toldo.
- **Verde claro** (verde-claro): subtítulos y pestañas inactivas sobre el toldo, borde del botón claro, selección de texto, chip de persona, celdas de ración en «En casa» y la etiqueta de precio cuando el cambio abarata.
- **Verde bien** (verde-bien): cifras que celebran (0 g a la basura, ajustes al alza).

### Neutral
- **Suelo** (suelo): fondo de la app y de la hoja inferior; texto sobre el toldo y sobre tinta.
- **Papel** (papel): botones, notas, entradas, casillas, tabla de macros.
- **Tinta** (tinta): texto principal, bordes de 2 px de controles, filetes de 3 px, botón primario, casillas y chips marcados, barra de llenado del cartel.
- **Tinta 2 / Tinta 3** (tinta-2, tinta-3): texto secundario y etiquetas de fila (comida del día, pasillo), texto tachado.
- **Línea / Línea 2** (linea, linea-2): separadores de fila de 1 px; bordes discretos (entradas de cantidad, equipo, celdas vacías discontinuas, asa de la hoja).

### Named Rules
**La regla del dinero amarillo.** El amarillo solo pinta dinero: el cartel de presupuesto, las etiquetas de precio y la diferencia de coste. Botones, pestaña activa, casillas, chips, foco y selección van en tinta o en verde. Si algo amarillo no es un precio, sobra.

**La regla del coral que avisa.** El coral solo aparece cuando hay que hacer algo o algo va mal. Nunca decora.

## Typography

**Display Font:** Barlow Condensed 800 y 600, autoalojada en woff2 (con Arial Narrow, sans-serif)
**Body Font:** pila del sistema (system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, sans-serif)

**Character:** la condensada pesada es el rotulador negro sobre el cartel; la fuente del sistema es la letra pequeña del puesto. Todas las cifras usan numerales tabulares.

### Hierarchy
- **Cifra de cartel** (800, 4rem en el presupuesto y 3rem en la compra, 0.85): solo el importe del cartel principal.
- **Display** (800, 2.25rem, 0.95, mayúsculas): título de la cabecera; 2.5rem en el nombre de la receta.
- **Headline** (800, 1.625 a 1.875rem, 1, mayúsculas): nombre del día, tienda, secciones de receta, título de la hoja.
- **Title** (800, 1.125 a 1.25rem): títulos de nota en mayúsculas, etiquetas de precio, cantidades («1×») en la lista; cifras de datos y macros a 1.5 a 1.75rem.
- **Plato** (600, 1.0625rem, 1.3): nombre del plato en filas y alternativas.
- **Body** (400, 1rem, 1.5): texto corrido; pasos de receta a 1.0625rem/1.55 con 68ch de ancho máximo. Secundario a 0.875 a 0.9375rem en tinta-2.
- **Label** (700, 0.75rem, 0.06em, mayúsculas, tinta-3): nombre de la comida en cada fila (desayuno, comida…) y pasillo del súper. Son datos, no adornos.

### Named Rules
**La regla del rotulador.** Las cifras de dinero, kcal, macros y cantidades van en Barlow Condensed 800; el texto que se lee en frases, nunca.

## Layout

Columna única de 600 px como máximo, centrada; por encima de 640 px el fondo pasa a gris verdoso (#e4e9e5) y la columna lleva un borde de 1 px, pero el diseño es solo para móvil. Márgenes laterales de 16 px (s4) en todo. Escala de espaciado de 4 px: 4, 8, 12, 16, 24, 32, 48. Las secciones (días, tiendas, bloques de receta) se separan 32 px (s6). El cartel de presupuesto se monta sobre el borde inferior del toldo (margen superior negativo) para que parezca clavado en la lona. Filas táctiles de 60 a 64 px; controles de 44 a 48 px de alto. La barra de pestañas es fija abajo, 64 px más el área segura, con cinco columnas iguales; la cabecera respeta el área segura superior.

## Elevation & Depth

Plano por defecto: la profundidad la dan los filetes de tinta y el contraste suelo/papel, no las sombras. Solo el papel clavado se levanta: el cartel, el aviso «imposible» y las etiquetas de precio llevan sombra difusa y un giro leve. La hoja inferior lleva sombra hacia arriba sobre un velo de tinta al 45 %.

### Shadow Vocabulary
- **Sombra de cartel** (`box-shadow: 0 10px 18px -6px rgb(20 26 23 / 0.28), 0 2px 3px rgb(20 26 23 / 0.12)`): cartel de presupuesto y de compra, aviso «imposible».
- **Sombra de etiqueta** (`box-shadow: 0 3px 6px -2px rgb(20 26 23 / 0.3)`): etiquetas de precio; desaparece cuando el artículo se marca.
- **Sombra de hoja** (`box-shadow: 0 -12px 32px -8px rgb(20 26 23 / 0.28)`): hoja inferior de cambiar plato.

### Named Rules
**La regla del papel clavado.** Solo lo que es un cartel (dinero, o el aviso de presupuesto imposible) se gira y hace sombra. Todo lo demás está plano sobre el suelo.

## Shapes

Esquinas casi rectas: 2 px en papel clavado (cartel, etiquetas, chip de persona), 3 px en controles pequeños (casillas, chips, celdas, entradas de cantidad), 4 px en botones, notas, entradas y tabla de macros. Las únicas curvas son la hoja inferior (10 px arriba), su asa, el interruptor (píldora) y la chincheta (círculo). Los bordes de control son de 2 px en tinta; las cabeceras de sección y los datos llevan un filete superior o inferior de 3 px en tinta. Giros: el cartel −1.1°, el aviso imposible −0.8°, y las etiquetas de precio alternan −1.6°, −0.5°, 0.6° y −1.1° por fila para que parezcan clavadas a mano.

## Components

### Buttons
Rectos y con peso, como un letrero de cartón.
- **Shape:** 4 px de radio, borde de 2 px en tinta, 44 px de alto mínimo, texto 700 a 1rem.
- **Base:** papel con tinta; hover a suelo; pulsado baja 1 px.
- **Primario:** fondo tinta, texto suelo; hover #2b3530. Es la acción principal en el cuerpo (generar, ajustar, planificar).
- **Claro (sobre el toldo):** transparente, borde verde claro, texto suelo; hover verde toldo 2. Es la acción de la cabecera («Nueva»/«Generar»).
- **Plano:** sin borde ni fondo; hover con verde al 8 %.
- **Icono:** 44×44, sin borde, tinta-2; hover verde al 8 %.
- **Foco:** contorno de 3 px en verde toldo con 2 px de separación; sobre el toldo, en suelo.

### Chips
- **Filtro (cocinas, etc.):** 40 px de alto, borde de 2 px en tinta, radio 3 px, papel, con un cuadradito de 10 px delante. Marcado: fondo tinta, texto y cuadradito en suelo.
- **Persona:** verde claro con texto verde toldo, radio 2 px, icono de 14 px; marca quién come en una toma.

### Cards / Containers
- **Nota:** papel, borde de 2 px en tinta, radio 4 px, 12×16 px de relleno, icono a la izquierda, título condensado en mayúsculas. Variante de atención: coral suave con borde coral e icono coral tinta.
- **Datos:** tres columnas bajo el cartel, cada una con filete superior de 3 px en tinta, cifra condensada y leyenda pequeña.
- **Macros:** fila de cinco celdas en papel con borde de 2 px en tinta y divisores de 1 px.
- **Sombra:** ninguna, ver Elevation & Depth.

### Inputs / Fields
- **Entrada:** 48 px, borde de 2 px en tinta, radio 4 px, papel, texto 600 a 1.0625rem. La de euros usa Barlow Condensed 800 a 1.75rem.
- **Cantidad:** 72 px de ancho, borde de 2 px en línea 2, radio 3 px.
- **Casilla de la compra:** 28 px, borde de 2 px en tinta, radio 3 px; marcada, fondo tinta y check en suelo; el nombre se tacha y la etiqueta de precio se apaga a línea/tinta-3 sin sombra.
- **Interruptor:** píldora de 52×30 en línea 2; activo en verde toldo.
- **Foco:** contorno de 3 px en verde toldo.

### Navigation
- **Cabecera (toldo):** verde toldo, título condensado en mayúsculas, subtítulo en verde claro, acción clara a la derecha. En receta, enlace «volver» en verde claro encima del título.
- **Pestañas:** barra fija inferior en verde toldo con cinco destinos (Semana, Compra, Recetario, En casa, Ajustes), icono de trazo de 24 px y etiqueta de 0.75rem. Inactiva en verde claro; activa en suelo con una raya superior de 3 px en suelo.

### Selector de semanas
Fila de botones sobre el toldo, visible solo con dos semanas o más: 52 px, borde de 2 px en verde claro, «Esta semana / La próxima» en pequeño y las fechas en Barlow 800. La elegida, en suelo con texto tinta.

### Fotos y recetario
Fotos 4:3 con radio de 3 px y sin sombra: miniatura de 64 px en las filas del menú y en las alternativas, a sangre en la receta con el crédito debajo. El recetario es una rejilla de dos columnas por cocina, sin cajas alrededor: foto, tipo, nombre, tiempo y kcal, y botón «Próximo menú» (en tinta con check cuando está añadido). Arriba, índice de cocinas fijo que se desplaza en horizontal.

### Cartel de precio (firma)
Tarjeta amarilla con radio de 2 px, girada −1.1°, con sombra de cartel y una chincheta verde de 14 px centrada arriba. Lleva la cifra grande, «de X €», una barra de llenado de 10 px en tinta sobre tinta al 14 % y el resto en 600. Al entrar se clava: baja 14 px desde −4° hasta su giro en 0.7 s con la curva de salida. Sus hijas son las **etiquetas de precio**: amarillo, Barlow 800 a 1.125rem, radio 2 px, sombra de etiqueta, giro variable por fila; en verde claro cuando el cambio abarata.

### Aviso imposible
Cuando el presupuesto no alcanza, un cartel coral pleno (no amarillo), girado −0.8°, con sombra de cartel, título condensado de 2rem y acciones apiladas. Es el único papel clavado que no es amarillo, porque dice que el dinero no llega.

### Hoja inferior
Para cambiar un plato: panel en suelo con radio de 10 px arriba, asa de 44×5, máx. 88 dvh, sube 40 px con fundido en 0.35 s. Cada alternativa es una fila de 64 px con su etiqueta de precio de diferencia.

### Aviso flotante y carga
- **Aviso flotante:** pastilla en tinta con texto suelo, radio 4 px, sobre la barra de pestañas; sube 20 px al aparecer.
- **Carga:** velo de suelo al 86 % con desenfoque de 3 px y una caja en papel con borde de 2 px en tinta (no un cartel amarillo), cifra condensada y barra de avance en tinta.

## Do's and Don'ts

### Do:
- **Do** reservar el amarillo (#ffe14d) para importes: cartel de presupuesto, etiquetas de precio y diferencias de coste.
- **Do** usar el coral solo para avisos que piden acción o para el presupuesto imposible.
- **Do** rotular cifras y cabeceras en Barlow Condensed 800 en mayúsculas, con un filete de 3 px en tinta debajo.
- **Do** variar el giro de las etiquetas de precio por fila (−1.6°, −0.5°, 0.6°, −1.1°).
- **Do** mantener esquinas de 2 a 4 px y bordes de control de 2 px en tinta.
- **Do** marcar el estado activo (pestaña, casilla, chip) en tinta o suelo, y el foco con un contorno de 3 px en verde toldo.
- **Do** usar iconos de trazo SVG de 24 px con trazo 2 y puntas redondas.

### Don't:
- **Don't** pintar de amarillo botones, pestañas, casillas, chips, foco, selección ni cajas de carga.
- **Don't** poner texto encima de las fotos, ni usar degradados o tarjetas redondeadas de recetario.
- **Don't** girar ni dar sombra a nada que no sea un cartel (dinero o presupuesto imposible).
- **Don't** usar Barlow Condensed para texto corrido ni la fuente del sistema para cifras de dinero.
- **Don't** redondear esquinas por encima de 4 px salvo la hoja inferior, su asa, el interruptor y la chincheta.
