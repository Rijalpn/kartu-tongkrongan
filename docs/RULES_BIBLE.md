# Kartu Tongkrongan Rules Bible

Version: 0.2

This document freezes the current rules so the game engine can be tested
against the tongkrongan version instead of generic Capsa Banting rules.

## Core Identity

- Web card game inspired by Capsa Banting / Big Two.
- Uses a standard 52-card deck.
- No printed jokers.
- Rank order, low to high: `3 4 5 6 7 8 9 10 J Q K A 2`.
- Suit order, low to high: `diamond club heart spade`.
- Card `2` is the highest rank, but it still has to follow the active combo
  type. A single `2` cannot answer a pair, triple, straight, flush, or full
  house.

## Players

- Best mode: 4 players.
- Minimum start: 3 players.
- 4 players receive 13 cards each.
- 3 players receive 13 cards each and the remaining cards are not played in
  that round.
- Turn direction is clockwise.

## Valid Combos

- Single: exactly 1 card.
- Pair: exactly 2 cards of the same rank.
- Triple: exactly 3 cards of the same rank.
- Straight: exactly 5 cards with consecutive ranks.
- Flush: exactly 5 cards with the same suit.
- Full house: exactly 5 cards, one triple plus one pair.
- Four of a kind: exactly 4 cards of the same rank.
- Straight flush: exactly 5 consecutive cards with the same suit.

## Combo Comparison

### Single, Pair, Triple

- A combo can only be answered by the same combo type.
- Higher rank wins.
- For single cards, equal rank is decided by suit.
- For pairs, equal rank is decided by the highest suit inside the pair.
- Triple equal rank cannot normally happen with one deck, so rank is enough.

### Straight

- A straight can be answered by:
  - a higher straight;
  - any flush;
  - any straight flush;
  - any full house.
- Straight strength is decided by the starting rank.
- Example: `3-4-5-6-7` loses to `4-5-6-7-8`.
- If the straight sequence is identical, compare the suit of the starting card.
- Example: a `3-4-5-6-7` starting with `3 diamond` loses to one starting with
  `3 spade`.

### Flush

- A flush can be answered by:
  - a flush with a higher suit;
  - any straight;
  - any straight flush;
  - any full house.
- Flush vs flush is decided by suit only.
- If both flushes have the same suit, another flush cannot answer it.
- A spade flush can still be answered by any straight.

### Straight Flush

- A straight flush beats normal straights and normal flushes.
- A straight flush can only be answered by a full house.

### Full House

- Full house is the strongest 5-card category.
- A full house can only be answered by a higher full house.
- Full house strength is decided by the rank of its triple.
- Example: `777 + pair` loses to `888 + pair`.

### Four Of A Kind

- Four of a kind can be answered by:
  - a higher four of a kind;
  - a bomb made from a pair of rank `2`.
- It does not join the straight/flush/full-house lane.

## Bomb Rule

- Bomb is a pair of rank `2`.
- Bomb can only be used against an active four of a kind.
- Bomb can be played when the turn reaches the player holding the pair of `2`.
- If a bomb succeeds:
  - the bomber gets 5 points;
  - the round ends immediately;
  - cards are shuffled and a new round starts.

## Skip And Refresh

- Skip is manual in the MVP.
- The UI may guide the player, but it should not auto-skip for now.
- If the active combo is unanswered by everyone else, control returns to the
  last player who played a valid combo.
- The table refreshes and that player may play any valid combo.

## Finish, Lawan, Waris

- When a player runs out of cards, the table does not automatically refresh.
- Remaining players must first try to answer the last combo from the finished
  player. This is `lawan`.
- If every remaining player skips or cannot answer, the table is inherited by
  the next player in turn order. This is automatic `waris`.
- After waris, the table refreshes and the inheriting player may play any valid
  combo.

## Scoring

- First player to empty hand: 3 points.
- Second player to empty hand: 2 points.
- Third player to empty hand: 1 point.
- Last player: 0 points.
- Successful bomb: 5 points to the bomber and the round ends immediately.

## Room Target

- Preset targets: 50, 100, 150 points.
- Custom target is allowed.
- When a player reaches the room target, the room match ends.

## Match Titles

Final standing titles are permanent account history:

- Rank 1: `Champions`
- Rank 2: `Arsenal DNA`
- Rank 3: `medioker`
- Rank 4: `Cacing`

## Ranking Tiebreaker

- Higher cumulative room score ranks higher.
- If scores are tied, the latest round finish position decides it.
- Better latest finish position ranks higher.

## Product Notes

- Accounts need username, avatar, persistent titles, and track record.
- Room lobby needs target selection, player slots, ready/start flow, and exit.
- Friend request can ship after the core room loop is stable.
- Realtime game state must be server-authoritative so players cannot fake
  hands or moves from the browser.

## Open Questions

- Confirm whether every consecutive 5-rank window is legal, including
  `J-Q-K-A-2`. Current implementation allows it because it follows the declared
  rank order.
- Decide later whether 3-player leftover cards are visible to nobody or shown
  after the round.
