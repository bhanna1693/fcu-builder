# FCU Builder

FCU Builder is a JSON-driven firearm configuration app for exploring compatible builds by FCU family.

The app currently includes:
- SIG P365 family
- SIG P385 family (Compact, Carry, Full, Comp, MACH3D)
- Ruger RXM family

Compatibility is driven from schema JSON files (source of truth), and the UI enforces a guided selection flow.

## What the app does

- Select an FCU family first.
- Select parts in dependency order:
  1. Grip module
  2. Slide
  3. Barrel
  4. Magazine
  5. Optional compensator
- Hide incompatible options behind a "Show blocked options" toggle that explains each one.
- Show build status and which parts are still needed.
- Recolour the frame and slide in the preview.
- Keep the build in the page address, with a button to copy a link to it.
- Provide one-click presets for common configurations.
- Show the build in a 3D preview that updates as parts are picked. Drag to rotate, spin it, or take it apart.

## 3D preview

The models are drawn in code with three.js from the look-only sizes in `src/lib/visuals/partVisuals.ts`.
They are approximate and never affect compatibility. A new part needs an entry there; a test fails without one.

## Live site

https://bhanna1693.github.io/fcu-builder/

Every push to `main` runs lint and tests, then deploys the site with `.github/workflows/deploy.yml`.
In the repository's Settings → Pages, the source must be set to "GitHub Actions".

## Source of truth

Compatibility data lives in:
- `src/data/fcu_schemas/p365.json`
- `src/data/fcu_schemas/p385.json`
- `src/data/fcu_schemas/rxm.json`

The TypeScript logic converts these schemas into runtime parts and applies generic validation using schema-defined compatibility pairs.

To add a family, create its JSON file and register it in `src/data/fcu_schemas/index.ts`.

The P385 file lists only the slide, barrel and grip pairings SIG ships, because SIG has not published a
cross-model fit chart. Other P385 combinations are blocked as "not factory-confirmed", which does not mean
they are known not to fit. P385 magazines are P320-pattern; no other P320 or P365 parts are listed as fitting.

## Getting started

### Prerequisites
- Node.js 20+ recommended
- npm

### Install dependencies

```bash
npm install
```

### Run locally

```bash
npm run dev
```

Then open the local URL shown by Vite (typically `http://localhost:5173`).

## How to use

1. Choose an FCU family.
2. Pick a grip module.
3. Pick a slide (options are filtered/disabled based on prior choices).
4. Pick a barrel.
5. Pick a magazine.
6. Optionally pick a compensator.
7. Use presets at the top for quick loading of known builds.

If a selection would produce an invalid combination, the option is blocked. Use "Show blocked options" to see it and the reason.

## Scripts

- `npm run dev` - start development server
- `npm run test` - run unit tests (Vitest)
- `npm run lint` - run ESLint
- `npm run build` - type-check and build production bundle
- `npm run preview` - preview production build
