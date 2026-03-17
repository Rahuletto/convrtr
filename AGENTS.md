# AGENTS.md — convrtr

## Build & Run
- **Dev:** `bun run dev` (port 6070) | **Build:** `bun run build` | **Start:** `bun run start`
- Uses Bun runtime, ManicJS framework (file-based routing + Elysia backend), no test framework configured.

## Architecture
- `app/routes/` — File-based pages (index, convert/, compress/). Each route is a React component.
- `app/api/` — Elysia API endpoints (file-based).
- `app/components/` — React components (DropZone, FormatDropdown, CompressDropdown, FilePreviewPanel, etc.).
- `app/FileContext.tsx` — React context for shared file state (`useFiles` hook).
- `manic.config.ts` — App config (port, view transitions, swagger off).
- `app/global.css` — Tailwind v4 + custom CSS theme vars (--theme-*) and utility classes (.btn-primary, .border-box, .dotted-noise).

## Code Style
- **TypeScript strict mode**, ESM (`"type": "module"`). Use `@/*` path alias for `app/*`.
- **React 19** with JSX transform (`react-jsx`). Functional components, hooks, explicit interfaces for props/context.
- **Tailwind v4** for styling; custom theme colors defined as CSS variables in `global.css`.
- **ESLint:** strict + stylistic TS rules. `no-explicit-any: error`, unused vars prefixed with `_`.
- Named exports for components/hooks; default exports for route pages and App.
- Arrow functions for callbacks/inline; function declarations for components.
