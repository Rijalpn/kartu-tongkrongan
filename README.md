# Clash Deck

Web card game prototype based on custom tongkrongan Capsa Banting rules.

## Stack

- SvelteKit + TypeScript
- Cloudflare adapter for Workers
- Vitest for game-rule tests
- Lightweight HTML/CSS card visuals with a Clash Deck web asset

## Key Docs

- [Rules Bible](docs/RULES_BIBLE.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)

## Development

Install dependencies:

```sh
pnpm install
```

Start the local app:

```sh
pnpm dev
```

Run checks:

```sh
pnpm check
pnpm lint
pnpm test
```

Build for Cloudflare:

```sh
pnpm build
```

Deploy to Cloudflare Pages:

```sh
pnpm run deploy:pages
```

Preview the production build:

```sh
pnpm preview
```
