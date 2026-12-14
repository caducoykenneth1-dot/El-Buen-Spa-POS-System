# Logo Implementation Prompt for El Buen Spa POS

## New Logo Assets (in project root)

| File | Use Case |
|------|----------|
| `logo-final-master.svg` | Primary horizontal logo (wordmark with integrated U-cradle) |
| `logo-final-horizontal.svg` | Horizontal lockup with standalone symbol |
| `logo-final-stacked.svg` | Stacked lockup (symbol above wordmark) |
| `logo-final-symbol.svg` | Standalone U-cradle symbol (favicon, app icon, avatar) |
| `logo-final-small.svg` | Small-size cut (16-24px) — abbreviated "EL BN" + cradle |
| `logo-final-reversed.svg` | White version for dark backgrounds |

---

## Implementation Checklist

### 1. Web App (`apps/web/`)

**Replace PWA icons** (`apps/web/public/icons/`):
```bash
# Generate all sizes from logo-final-symbol.svg (square) or logo-final-master.svg (wide)
# Sizes needed: 72, 96, 128, 144, 152, 192, 384, 512
# Use: npx @vicons/utils or sharp CLI
```

**Update `vite.config.ts`** manifest:
```ts
manifest: {
  name: 'El Buen Spa POS',
  short_name: 'Spa POS',
  // Update icons array with new logo-final-symbol.svg derivatives
  theme_color: '#1a1020',  // Keep existing
  background_color: '#f5f5f5',
}
```

**Update `index.html`** favicon:
```html
<link rel="icon" type="image/svg+xml" href="/logo-final-symbol.svg">
<link rel="apple-touch-icon" href="/icons/icon-192x192.png">
<link rel="manifest" href="/manifest.webmanifest">
```

**Update login/landing components** — replace any existing logo with:
- `logo-final-horizontal.svg` (header/navigation)
- `logo-final-stacked.svg` (login page center)
- `logo-final-symbol.svg` (favicon, loading states)

### 2. API/Docs (`apps/api/`)

**Swagger UI** (`apps/api/src/main.ts`):
```ts
// Already uses custom title — add logo to Swagger config
const config = new DocumentBuilder()
  .setTitle('Spa POS API')
  // Add custom CSS to inject logo-final-symbol.svg in Swagger header
```

### 3. Docker/Production

**Nginx** (`infra/nginx.conf`) — add logo to error pages or custom 404/50x pages.

### 4. Documentation

**README.md** — replace any logo references with new assets.

---

## Color Spec (for dev reference)

| Usage | Value |
|-------|-------|
| Primary (logo) | `#1a1020` |
| Reversed (on dark) | `#ffffff` |
| Background (light) | `#fafafa` / `#ffffff` |
| Background (dark) | `#1a1020` |

---

## Clear Space & Minimum Size

- **Clear space**: 1x symbol height (U-cradle height) on all sides
- **Minimum width**: 120px (horizontal), 80px (stacked), 24px (symbol only)
- **Small-size cut**: Use `logo-final-small.svg` below 120px width

---

## Quick Commands

```bash
# 1. Generate PNG icons from SVG (requires sharp or imagemagick)
npx @vicons/utils logo-final-symbol.svg --sizes 72,96,128,144,152,192,384,512 --out-dir apps/web/public/icons

# 2. Generate favicon.ico (16, 32, 48)
npx @vicons/utils logo-final-symbol.svg --ico --out apps/web/public/favicon.ico

# 3. Generate web manifest
# (update vite.config.ts manifest icons array, then rebuild)

# 4. Build and test
cd apps/web && npm run build && npm run preview
```

---

## Files to Update (grep for old logo references)

```bash
grep -r "el-buen-logo" apps/
grep -r "icon-.*\.png" apps/web/public/
grep -r "favicon" apps/web/
```

---

## Notes

- **Do not modify** `el-buen-logo.svg` / `el-buen-logo.png` — keep as archive
- New assets use **same brand color** `#1a1020` — no CSS variable changes needed
- The U-cradle symbol is **the distinctive mark** — prefer it for small spaces (favicon, mobile tab, avatar)
- Horizontal lockup for headers/navigation; Stacked for centered layouts (login, print)