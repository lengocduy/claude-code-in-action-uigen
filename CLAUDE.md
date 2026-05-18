# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

UIGen is a Next.js 15 app that lets a user describe a React component in chat and watch Claude assemble it live. Generated files live in an **in-memory virtual file system** — nothing is ever written to disk. Preview is rendered client-side by transforming JSX with `@babel/standalone` and loading modules via an import map of blob URLs.

## Commands

```bash
npm run setup       # install deps, generate Prisma client, run migrations (run this first)
npm run dev         # next dev with turbopack
npm run dev:daemon  # same, backgrounded, logs to logs.txt
npm test            # vitest (jsdom env); `npm test -- path/to/file.test.ts` for a single file
npm run lint        # next lint
npm run db:reset    # prisma migrate reset --force (wipes dev.db)
```

Do **not** run `npm audit fix` — deps are pinned to a working set and `audit fix` can bump past compatible versions and break the app.

## Environment

- `.env` ships with `ANTHROPIC_API_KEY=your-api-key-here`. If the key is missing or still the placeholder, `getLanguageModel()` in `src/lib/provider.ts` returns a `MockLanguageModel` that streams canned tool calls (creates a Counter / ContactForm / Card based on the prompt). Bear this in mind when testing — without a real key you will never hit Claude.
- The model ID is hard-coded in `src/lib/provider.ts` (currently `claude-haiku-4-5`).
- `node-compat.cjs` is imported at the top of `next.config.ts` to delete `globalThis.localStorage`/`sessionStorage` on the server. Node 25+ exposes these globals by default, which makes SSR `typeof localStorage === "undefined"` guards in dependencies misbehave. Keep this shim; do not gate it on a Node version.

## Coding style

- **Comments**: use sparingly. Only add a comment when the code is genuinely complex or the _why_ is non-obvious (hidden constraints, subtle invariants, workarounds for known bugs). Do not write comments that restate what well-named code already says, and do not narrate what a change does (that belongs in the commit message / PR description).

## Architecture

### Virtual file system (`src/lib/file-system.ts`)

`VirtualFileSystem` is the single source of truth for "generated" files. It supports `serialize()` (flat `Record<path, FileNode>`) and `deserializeFromNodes()`. The same instance is shared between:

- the React tree via `FileSystemProvider` (`src/lib/contexts/file-system-context.tsx`)
- the chat request body — the client posts `fileSystem.serialize()` with every message
- the server route, which rebuilds a fresh `VirtualFileSystem` per request from the posted snapshot

Because the FS lives in memory and is re-hydrated each turn, **the server-side FS is per-request**; any tool execution on the server mutates a throw-away instance whose final state must round-trip back to the client. The client mirrors the mutations itself via `handleToolCall` in `FileSystemProvider`, which interprets tool args as they stream in — that is how the file tree and preview update in real time during a generation.

### AI generation loop (`src/app/api/chat/route.ts`)

- Uses Vercel AI SDK `streamText` with two tools defined in `src/lib/tools/`: `str_replace_editor` (view/create/str_replace/insert) and `file_manager` (rename/delete).
- A system prompt from `src/lib/prompts/generation.tsx` is prepended on every request with Anthropic `cacheControl: ephemeral`. The prompt mandates: root `/App.jsx` entry, Tailwind only, no HTML files, `@/` alias for local imports.
- `maxSteps` is 40 with a real key, 4 with the mock — the mock model relies on `toolMessageCount` to know which canned step to emit, so changing this can desync the mock.
- `onFinish` persists `messages` and `fileSystem.serialize()` as JSON strings on the `Project` row, but only if a `projectId` is supplied **and** the user is authenticated. Anonymous chats are not persisted server-side.

### Preview pipeline (`src/lib/transform/jsx-transformer.ts` + `src/components/preview/PreviewFrame.tsx`)

- Every `.jsx/.tsx/.js/.ts` file is transformed with `Babel.transform` (presets: `react` automatic + `typescript`) into a `Blob` URL.
- An import map is assembled covering: every blob, every `@/`-aliased variant, every extensionless variant, plus third-party packages resolved through `https://esm.sh/<pkg>`. Missing local imports get a stub component so a partial generation still renders.
- The result is injected as `srcdoc` into a sandboxed iframe (`allow-scripts allow-same-origin allow-forms`) with `cdn.tailwindcss.com` for styling and a small `ErrorBoundary` wrapper.

### Persistence and auth

- Prisma + SQLite (`prisma/dev.db`). The generated client is written to `src/generated/prisma`, **not** `node_modules/@prisma/client` — `src/lib/prisma.ts` imports from there. If you regenerate, keep this custom output path.
- Auth is JWT-in-cookie via `jose` (`src/lib/auth.ts`). `JWT_SECRET` falls back to `development-secret-key` if unset — fine locally, not for any deploy.
- `src/middleware.ts` only gates `/api/projects` and `/api/filesystem` (neither route currently exists in the tree — the chat API is unprotected by design; auth is checked inline in the `onFinish` save).
- Anonymous flow (`src/lib/anon-work-tracker.ts`): an anon user's messages + FS snapshot are mirrored to `sessionStorage`. After sign-up/sign-in, that snapshot is meant to be promoted to a real `Project`. If you change message/FS shapes, update the tracker too.

### Routing

- `/` redirects authed users to their newest project (creating one if none exist); anon users see `MainContent` with no `projectId`.
- `/[projectId]` requires auth and loads a saved project.
- `MainContent` (`src/app/main-content.tsx`) is the single full-screen layout: chat on the left, Preview/Code tabs on the right. Both panels share the FS via `FileSystemProvider`.

## Testing notes

- Vitest with `jsdom` and `vite-tsconfig-paths` (so `@/` works in tests). Config: `vitest.config.mts`.
- Tests live next to source in `__tests__` folders. Key suites: `src/lib/__tests__/file-system.test.ts`, `src/lib/transform/__tests__/jsx-transformer.test.ts`, `src/lib/contexts/__tests__/*`, `src/components/chat/__tests__/*`.
- No test setup file is registered; tests that need fetch/storage mocks set them up inline.

## Database

The database schema is defined in the @prisma/schema.prisma file. Reference it anytime you need to understand the structure of data stored in the database.
