<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## gVIANAym project instructions

The complete permanent product and engineering rules are in [`AGENTS-gVIANAym.md`](AGENTS-gVIANAym.md). Read that file, the requirements in `gVIANAym-requisitos-para-Claude-Code.md`, and the applicable architecture documents before changing project behavior.

Treat the Next.js guidance above as additional framework guidance; it does not replace the gVIANAym rules. The project's requirements and architecture are authoritative for product behavior. When they conflict, record the conflict and ask the project owner before making a product decision.

Follow the installed Next.js documentation in `node_modules/next/dist/docs/` before writing Next.js code, and heed upgrade notices unless the project owner declines the upgrade.
