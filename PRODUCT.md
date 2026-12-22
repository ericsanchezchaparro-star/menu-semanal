# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML/CSS/JS without framework or build step, installable as a PWA (service worker, offline). Chosen with the user at planning time. Hosting planned on GitHub Pages; publishing needs the user's confirmation.

## Users

Two men, 30 years old, 178 cm, 90 kg, living together, who want to lose weight down to 78 kg. One of them uses the app on a single phone: he plans the week and does the shopping. Main moment of use: planning the week on Sunday, sitting down and unhurried (generate the week, swap dishes, check cost). Secondary: the shopping trip with the checklist, and reading a recipe while cooking.

## Product Purpose

Plan a healthy, balanced weekly menu (breakfast, lunch, dinner, snacks) for two, with easy or medium recipes, and produce the shopping list priced with Mercadona's real catalogue. Success: a week that fits the calorie target, never exceeds the weekly budget, and wastes no food.

## Positioning

The plan is built from real Mercadona products and whole packages: every perishable item bought is used up that week (quantities are adjusted to finish packs), the budget is a hard limit, and meals eaten away from home are excluded from planning and cost.

## Operating Context

- Shopping mainly at Mercadona; an Asian supermarket for specific products (gochujang, fish sauce...), with approximate editable prices.
- Kitchen equipment: oven, microwave, air fryer, hand blender, stand blender, toaster, ceramic hob. No other equipment.
- Prices come from Mercadona's public API (script `scripts/descargar_mercadona.mjs`), refreshed manually.
- Spanish language, euros, Spanish food culture.

## Capabilities and Constraints

- Never aubergine (berenjena) or artichoke (alcachofa).
- Difficulty easy or medium only.
- Cuisines selectable: española, mediterránea, griega, italiana, mexicana, sudamericana, china, japonesa, coreana, sudeste asiático, india, oriente medio, magrebí.
- Swap any dish ("no me gusta" vetoes it permanently).
- Recipe book (Recetario) grouped by cuisine; any dish can be queued for the next generated menu.
- Weeks are stored separately (menu, ticked shopping list, starting inventory); generating a new week never deletes earlier ones.
- Per day and meal: 2, 1 or 0 people eating at home.
- Zero waste of perishables; leftovers of long-life, frozen or pantry items go to a home inventory used first next week.
- Shopping list with checkboxes that persist on the device.
- Data stays on the device (localStorage). No sync, no accounts.
- Nutrition values are approximations; the app is general guidance, not medical advice.

## Evidence on Hand

Real Mercadona catalogue (data/mercadona.json, ~4,400 products, warehouse mad1). 161 recipes written for this app. One real, openly licensed photo per recipe (data/fotos.json holds author, licence and source), shown as illustrative with its credit; do not fabricate food photography.

## Product Principles

1. The rules are hard: budget, zero waste, banned ingredients. The app says plainly when they can't be met instead of bending them.
2. Planning is calm and considered; show cost, calories and changes clearly so decisions are easy.
3. Show the user why: what each change costs, what leftover is being used up.
4. Everything works offline once installed.
