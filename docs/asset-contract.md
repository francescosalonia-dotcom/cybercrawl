# Asset contract

## Current status

The images in `art/` are concept references. Runtime sprites, backgrounds and card art remain to be produced. Keep code and UI under the developer's ownership.

## Proposed runtime layout

- `public/assets/environments/` — empty backgrounds and optional depth layers
- `public/assets/characters/` — separate transparent actor poses
- `public/assets/cards/` — text-free card illustrations
- `public/assets/icons/` — reusable SVG icons
- `public/assets/effects/` — independent effects

## Integration

Use stable actor and pose IDs, a fixed ground pivot in normalized canvas coordinates, and per-asset dimensions and anchors. Agree on exact dimensions with the engine before exporting. Keep labels, costs and frames in UI code. Record status and source in the manifest. See `art/combat.plan.json` for the provisional pose inventory.

## First review

Integrate one background, five base poses and one card illustration. Check readability at 120 px and at 1920 × 1080 before producing variants. Reference sheets remain in `art/`.
