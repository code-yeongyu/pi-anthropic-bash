# Contributing to pi-anthropic-bash

Keep changes small, targeted, and tested.

Before opening a PR, use Bun 1.5.0 (the CI version):

```bash
bun install --frozen-lockfile
bun run check
bun run test/lint-policy.ts
bun run test
npm pack --dry-run
```

`check` runs TypeScript 7.1.2 and Bun's built-in lint and format checks. `bun run lint:fix` applies fixes. The `.oxlintrc.json` and `.oxfmtrc.json` files are read by Bun; no standalone linter or formatter is needed. The policy smoke test checks failing and allowed examples in a temporary project.

The old `useConst` and `noExplicitAny` errors map to `prefer-const` and `typescript/no-explicit-any`. Non-null assertions, bare Node imports, control characters in regular expressions, and empty interfaces remain allowed. Both commands target `src/**/*.ts`, `test/**/*.ts`, and `vitest.config.ts`, excluding `dist` and `node_modules`.

For the npm-only path, run `npm ci`, `npm run typecheck`, and `npm test`. Keep both lockfiles in sync with `package.json` when updating dependencies. Check that the npm package includes the `pi.extensions` entry point and no tests or development configuration.

If behavior changes, update `README.md`, `CHANGELOG.md`, and tests.

Tests follow `#given X #when Y #then Z` naming with `// given / // when / // then` body comments.

Do not use `any`, `@ts-ignore`, or `@ts-expect-error`. Validate and narrow unknown data at boundaries.
