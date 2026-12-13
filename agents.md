# AGENTS.md

## Language

Write everything in English: code, comments, commit messages, docs and replies. UI copy is English
too; only a genuine German user-facing page would be German.

## Commits and pushing

Commit in small, logical steps, but **do not push after every commit**. Pushing `main` deploys the
site to Vercel, so push once a batch of related work is finished and verified, not per commit.

Every push to `main` starts a Vercel deployment. Pushing many times in quick succession hits
Vercel's rate limits, and later builds then fail. Batch several commits into one push, and wait for
that deployment to finish before the next push.

### Commit messages

Every commit uses this exact format:

```
type(scope): What was changed
```

- `type` is one of: `feat`, `fix`, `perf`, `docs`, `style`, `refactor`, `test`, `chore`, `build`, `ci`.
  Use `perf` for changes that only make something faster or lighter.
- `scope` is required and names the affected area: `planner`, `editor`, `journeys`, `maps`, `ui`,
  `offline`, `auth`, `server`, `pwa`, `a11y`, `css`, `deps`, `tests`, `changelog`, `preview`.
- The description starts with a capital letter, is one line, and says what changed: `Add`, `Fix`,
  `Move`, `Remove`, `Update`.
- No merge-style or free-form messages such as `update`, `wip`, or `fix stuff`.

Examples:

```
feat(editor): Add a desktop side panel for the route overview
fix(nav): Keep the left rail clear of the offline banner
perf(css): Exclude unused daisyUI components from the bundle
chore(deps): Bump dependencies and pin TypeScript 6.0.3
```

## Formatting and linting

Use `bun fmt` to format and `bun lint` to lint; don't add prettier, eslint or other tools.
Both scripts run through `bun --smol` to keep memory use low.

- `bun fmt` uses Bun's built-in formatter, configured in `bunfig.toml` (`[fmt]`); it formats Svelte
  too.
- `bun lint` uses Bun's built-in linter, configured in `bunfig.toml` (`[lint]`). It covers
  TypeScript/JavaScript; Svelte components are covered by `bun run check` and `bun fmt`.

## Changelog

`src/lib/changelog.ts` feeds the `/changelog` page and is for users. List only what people notice in
the app, in plain words. Leave out internals: database queries, APIs, refactors, tooling, tests and
deployment.

- One entry per UTC day: merge new changes into the day's existing release object instead of adding
  a second one with the same date (dates are keys and anchors on the page).
- No SemVer releases: don't bump `package.json` versions or add "Release version x" commits. Keep
  the daily entries and commit features normally.

## SvelteKit notes (Kit 3)

- Configuration lives in the `sveltekit({...})` plugin in `vite.config.ts`; `svelte.config.js` is
  gone and Kit refuses to start when one exists.
- `$app/environment` does not exist: import `browser`, `building`, `dev` and `version` from `$app/env`,
  and `page`, `navigating`, `updated` from `$app/state`. `$app/stores` is removed.
- `navigating` is never `null` - test `navigating.to`, not `if (navigating)`.
- `goto(url, { replaceState: true })` is deprecated; use `{ replace: true }`.
- `$lib` is removed: the project uses `#lib/*` (mapped in `package.json` `imports` and in
  `vitest.config.ts`).
- `$service-worker` is removed: `src/service-worker.js` reads `immutable`, `assets` and
  `prerendered` from `$app/manifest`, `version` from `$app/env`, and `resolve` from `$app/paths`.
- Error pages receive exactly `{ error: App.Error }` - no separate `status` or `data` props.
  `App.Error` has `status` and `message`; this app adds optional `requestId` and `hint`.
- The PWA is plugin-free: the app's own `src/service-worker.js` plus the static
  `static/manifest.webmanifest`, registered from the root layout. Don't add `@vite-pwa/sveltekit`.
- Unit tests run in `happy-dom`, not jsdom: jsdom 31 needs `undici` internals that Bun does not
  provide.

## Testing and builds

| Command            | What it does                                                 |
| ------------------ | ------------------------------------------------------------ |
| `bun run test`     | Vitest unit/component tests (`src/**/*.test.ts`), happy-dom  |
| `bun run test:e2e` | Playwright; it builds, previews on port 3021 and runs `e2e/` |
| `bun run check`    | `svelte-kit sync` + `svelte-check`                           |
| `bun run build`    | Production build                                             |
| `bun run dev`      | Dev server on `http://localhost:3021`                        |

Practical hints:

- Use `bun --smol run <script>` for memory-heavy runs (svelte-check, vite, tests) on smaller machines.
- Run one heavy job at a time (check, test, build) - don't run several suites in parallel.
- Unit tests live next to the code as `*.test.ts`. Shared mocks live in `src/lib/__mocks__/`
  (`$app/env`, `$app/forms`, `$app/navigation`, `$app/state`, `$app/stores`) and are wired up in
  `vitest.config.ts`.
- The real screens need Postgres and Google OAuth. To review UI without them, open `/preview`; it
  renders every screen with sample data.
- The e2e suite is mostly skipped placeholders and needs auth setup; it is not a substitute for the
  unit tests.
- Before pushing: `bun run check`, `bun lint`, `bun run test` and a `bun run build`.

## Browser previews

When a change needs visual verification, use the in-app preview tools (Code Mode `t3-code-*` tools),
not Playwright or another browser automation library.

1. Start the dev server in the background: `bun --smol run dev` from the repo root
   (`http://localhost:3021/`).
2. Open a preview tab: `preview_open({ url: "http://localhost:3021/", open: true, reuseExistingTab: false })`.
   Keep the returned `tabId`.
3. After navigation or actions settle, snapshot: `preview_snapshot({ tabId, includeImage: true, save: true })`
   for a screenshot (`save` returns a file path). Use `includeImage: false` when only DOM, text or
   accessibility data is needed.
4. Interact with `preview_act` (click/type/press/scroll) using `aria-ref` locators from the snapshot;
   re-snapshot after refs expire (navigation or a new snapshot).
5. Close the tab you opened with `t3_preview_close({ tabId })`, and stop the dev server.

`/preview` is the fastest way to reach every screen; the signed-in routes normally redirect to
login without a session.

Every UI change gets a visual check before it is pushed, across viewports, not just the default one:

- Sweep at least a narrow phone (320-360 px wide, portrait), a phone in landscape, a tablet
  (768 px) and a desktop (1280 px) with `preview_resize` (`mode: "freeform"` takes an explicit width
  and height).
- At each size check `document.documentElement.scrollWidth - innerWidth`: it must be 0 on every page
  you touched, or horizontal layout is broken.
- Measure instead of guessing: read element boxes, computed styles and text with `preview_evaluate`,
  and hide or restyle candidates live in the page to pin a culprit down before editing source.
- Common culprits: `auto` grid tracks growing to max-content (force `minmax(0, 1fr)`), `fieldset`'s
  default `min-width: min-content`, absolutely positioned `sr-only` inputs escaping a scroll
  container (make the pill `relative`), and flex items missing `min-w-0`.
- Also check an empty/error state and the page at both ends of its content (few and many rows) where
  the page has lists.
- Report what was measured (viewport, overflow, key boxes), not just "looks fine".
