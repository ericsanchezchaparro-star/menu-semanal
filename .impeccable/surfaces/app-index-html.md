---
version: 1
slug: "app-index-html"
primary_target: "app/index.html"
related_targets: []
---

# App: Menú semanal (todas las pantallas)

Scope: the whole installable app (Semana, Receta, Compra, Casa, Ajustes). Mode: Operate.
Audience/job: one person plans the week for two on Sunday, seated, unhurried; then shops with the list and cooks from the recipe.
Task: generate the week, read cost vs budget and calories, swap dishes, mark meals eaten out, tick the shopping list.
Constraints: budget and zero waste are hard rules; offline; Spanish; one phone, localStorage.

## Direction contract

THESIS: Money reads like a market stall. Every cost is a price card and the weekly budget is the headline card; the category default (fresh-green rounded recipe cards with food photos) is refused, and there are no photos.

OWN-WORLD: Stall-awning dark green shell (#1f3d34) on a cool pale ground (#f3f5f1), ink near-black (#141a17). Fluorescent price-card yellow (#ffe14d) is reserved for money only; fluorescent coral (#ff7a59) for "attention" (freeze this, over budget). Numerals in a heavy condensed face (Barlow Condensed 700/800, self-hosted) like black marker on card; body in the system UI stack. Square-cornered cards, thick ink rules, no gradients.

STORY: Open on the week: see at once what it costs against the budget, that nothing gets thrown away, and how each day lands on calories; swap what you don't fancy; then take the list to the shop.

FIRST VIEWPORT: Green header (week dates, regenerate). Below, the yellow budget card: "86,40 €" huge, "de 90 € · te sobran 3,60 €", a fill bar, and beside it two quiet facts (kcal/day average vs target, "0 g a la basura"). Then day sections: day name + kcal, four meal rows (meal label, dish, cuisine, swap). Bottom tab bar: Semana, Compra, Casa, Ajustes. Primary action: "Generar semana" in the header.

FORM: Market price signage, candidate 4 of 7 on my ordered list. seed:9864a2af81721e4f

Signature move: the price card — a yellow card, slightly rotated as if pinned, with marker-heavy condensed numerals; it appears for the budget, each shopping item's price and each dish's cost when swapping, and nowhere else.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
