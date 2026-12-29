# JIBGO development

JIBGO is a Next.js App Router modular monolith with PostgreSQL, Prisma, and Auth.js. The UI defaults to Tunisian Arabizi (Tounsi), with French and English available, and uses Tunisia, Africa/Tunis, and TND.

- Organize pages and REST routes in `src/app`. Keep use cases, Zod schemas, repository queries and authorization policies in `src/modules`.
- Use server-side authorization at each protected entry point. Re-read account state and roles from PostgreSQL. Keep browser authentication same-origin.
- Use Prisma migrations for schema changes. Never issue destructive database commands against an existing database or commit environment values, outbox contents, tokens, or passwords.
- Enforce role transitions and write audit events in the same transaction. Preserve the last active administrator.
- Use shadcn/ui primitives, keyboard-accessible forms, localized user-facing copy (Tounsi in natural chat-style Arabizi, French and English), and responsive layouts. Keep the offline cache public and allowlisted.
- Use `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, and `pnpm build` before delivery. Integration and browser tests require a dedicated PostgreSQL database. See the README.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
