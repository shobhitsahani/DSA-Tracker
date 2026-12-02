# Contributing to DSA-Tracker

Contributions are welcome. Keep changes focused, preserve existing design tokens and tests, and verify locally before opening a pull request.

## Branching

- Branch from `main` using a descriptive prefix (`feat/...`, `fix/...`, `docs/...`, `chore/...`).
- Keep pull requests scoped to a single concern.

## Commit Conventions

Commits are validated by Husky (`.husky/commit-msg`) and `commitlint` (`@commitlint/config-conventional`):

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`, etc.
- Keep commit body lines at or below 100 characters.
- Pre-commit hooks run `lint-staged` via `.husky/pre-commit`.

## Local Verification

Run the checks relevant to your change before pushing:

```bash
npm run theme:check
npm run typecheck
npm run lint
npm run test
npm run format:check
```

- `npm run theme:check` verifies generated theme tokens (`tokens:check`) and rejects raw/disallowed color usage (`scripts/check-theme-colors.mjs`).
- If you edit MCP server or curriculum files, also run `npm run mcp:check`.

## Agent & Generated Files Note

- `AGENTS.md` contains Next.js agent rules that `next dev` may regenerate automatically (`node_modules/next/dist/server/lib/generate-agent-files.js`). Do not manually strip or alter that block unless intentionally updating agent instructions.
