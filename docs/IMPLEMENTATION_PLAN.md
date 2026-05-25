# Implementation Plan

## Chosen Stack

- SvelteKit + TypeScript for the web app.
- Cloudflare adapter for zero-cost friendly deployment.
- Vitest for rules-engine tests.
- Cloudflare Workers / Durable Objects later for realtime rooms.
- Cloudflare D1 later for users, title history, friends, and match records.

## Phase 1: Local MVP

- Formalize rules in `docs/RULES_BIBLE.md`.
- Build pure TypeScript card and combo engine.
- Add unit tests for every custom comparison rule.
- Build a responsive lobby/table shell with original lightweight card visuals.

## Phase 2: Playable Browser Prototype

- Add local room state without accounts.
- Deal cards for 3-4 players.
- Let a player select cards, play, skip, refresh table, finish round, and score.
- Keep all rules enforced through the engine, not through UI-only checks.
- Keep a visible center stack for the current answer chain and hide public card
  counts at 5 cards or fewer.

## Phase 3: Realtime Private Rooms

- Keep the public frontend flow production-shaped: username auth shell, main menu,
  create room, join by room code, master-room settings, and room detail stats.
- Move room state into a Cloudflare Durable Object.
- Send each player only the cards they are allowed to see.
- Add reconnect, ready state, turn timers, and server-side move validation.

## Phase 4: Accounts And History

- Add username registration and avatar selection.
- Add title persistence, match history, and friend requests.
- Add D1 schema and migrations.

## Phase 5: Polish

- Add animation, sound toggles, mobile hand ergonomics, and PWA install.
- Add shuffle/deal animation after a round ends and before the next hand starts.
- Add more automated tests around waris/lawan, four of a kind, and score
  tiebreakers.
- Run browser checks across desktop and mobile viewports.
