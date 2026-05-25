<script lang="ts">
	import CardFace from '$lib/components/CardFace.svelte';
	import { TARGET_PRESETS } from '$lib/game/scoring';
	import type { Card } from '$lib/game/types';

	const players = [
		{ name: 'Host', score: 18, title: 'Champions', status: 'Ready' },
		{ name: 'Raka', score: 16, title: 'Arsenal DNA', status: 'Ready' },
		{ name: 'Dimas', score: 11, title: 'medioker', status: 'Waiting' },
		{ name: 'Empty', score: 0, title: 'Open slot', status: 'Invite' }
	];

	const previewCards: Card[] = [
		{ rank: '3', suit: 'diamond' },
		{ rank: '4', suit: 'club' },
		{ rank: '5', suit: 'heart' },
		{ rank: '6', suit: 'spade' },
		{ rank: '7', suit: 'spade' }
	];

	let target = $state(100);
</script>

<svelte:head>
	<title>Kartu Tongkrongan</title>
	<meta
		name="description"
		content="Prototype web game kartu tongkrongan berbasis SvelteKit dan Cloudflare."
	/>
</svelte:head>

<main class="shell">
	<section class="table-zone" aria-label="Meja permainan">
		<div class="topbar">
			<div>
				<p class="eyebrow">Private room</p>
				<h1>Kartu Tongkrongan</h1>
			</div>
			<div class="room-code">ROOM-240</div>
		</div>

		<div class="felt">
			<div class="pile">
				<p>Last combo</p>
				<div class="cards">
					{#each previewCards as card (card.rank + card.suit)}
						<CardFace {card} selected={card.rank === '7'} />
					{/each}
				</div>
				<strong>Straight</strong>
			</div>

			<div class="turn-ring" aria-label="Urutan giliran">
				{#each players as player, index (player.name)}
					<article class:active={index === 0} class="seat">
						<span>{player.status}</span>
						<strong>{player.name}</strong>
						<small>{player.score} pts</small>
					</article>
				{/each}
			</div>
		</div>
	</section>

	<aside class="control-zone" aria-label="Room controls">
		<div class="brand-lockup">
			<span class="mark">KT</span>
			<div>
				<strong>Lobby</strong>
				<small>3-4 players</small>
			</div>
		</div>

		<div class="target-control">
			<label for="target">Target poin</label>
			<div class="target-row">
				{#each TARGET_PRESETS as preset (preset)}
					<button class:chosen={target === preset} type="button" onclick={() => (target = preset)}>
						{preset}
					</button>
				{/each}
			</div>
			<input id="target" min="10" step="5" type="number" bind:value={target} />
		</div>

		<div class="standings">
			{#each players as player, index (player.name)}
				<article>
					<span>{index + 1}</span>
					<div>
						<strong>{player.name}</strong>
						<small>{player.title}</small>
					</div>
					<b>{player.score}</b>
				</article>
			{/each}
		</div>

		<div class="actions">
			<button type="button" class="primary">Start</button>
			<button type="button" class="secondary">Invite</button>
		</div>
	</aside>
</main>

<style>
	.shell {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: 24px;
		min-height: 100vh;
		padding: 24px;
	}

	.table-zone,
	.control-zone {
		min-width: 0;
	}

	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		margin-bottom: 18px;
	}

	.eyebrow,
	.pile p {
		margin: 0 0 6px;
		color: #d8c492;
		font-size: 0.76rem;
		font-weight: 800;
		text-transform: uppercase;
	}

	h1 {
		margin: 0;
		font-size: 2.1rem;
		line-height: 1.05;
	}

	.room-code {
		border: 1px solid rgba(248, 242, 228, 0.22);
		border-radius: 999px;
		padding: 10px 14px;
		background: rgba(20, 18, 12, 0.42);
		color: #f8f2e4;
		font-weight: 800;
	}

	.felt {
		position: relative;
		display: grid;
		min-height: calc(100vh - 112px);
		overflow: hidden;
		border: 1px solid rgba(248, 242, 228, 0.18);
		border-radius: 18px;
		background:
			linear-gradient(90deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px),
			linear-gradient(0deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px),
			linear-gradient(145deg, #214d34 0%, #15351f 58%, #102318 100%);
		background-size:
			26px 26px,
			26px 26px,
			auto;
		box-shadow:
			inset 0 0 0 10px rgba(11, 11, 8, 0.22),
			0 24px 60px rgba(0, 0, 0, 0.26);
		place-items: center;
	}

	.pile {
		display: grid;
		justify-items: center;
		gap: 12px;
		padding: 28px;
		text-align: center;
	}

	.cards {
		display: flex;
		width: min(460px, calc(100vw - 72px));
		min-height: 116px;
		align-items: end;
		justify-content: center;
	}

	.cards :global(.card-face) {
		margin-left: -18px;
	}

	.cards :global(.card-face:first-child) {
		margin-left: 0;
	}

	.pile strong {
		border-radius: 999px;
		padding: 9px 14px;
		background: rgba(11, 11, 8, 0.28);
		color: #f5df9f;
	}

	.turn-ring {
		position: absolute;
		inset: 18px;
		display: grid;
		grid-template-columns: repeat(2, minmax(116px, 160px));
		grid-template-rows: repeat(2, minmax(78px, auto));
		justify-content: space-between;
		align-content: space-between;
		pointer-events: none;
	}

	.seat {
		display: grid;
		gap: 4px;
		border: 1px solid rgba(248, 242, 228, 0.14);
		border-radius: 8px;
		padding: 12px;
		background: rgba(14, 13, 9, 0.6);
		box-shadow: 0 10px 22px rgba(0, 0, 0, 0.22);
	}

	.seat.active {
		border-color: rgba(222, 180, 92, 0.7);
	}

	.seat span,
	.seat small,
	.brand-lockup small,
	.standings small {
		color: rgba(248, 242, 228, 0.68);
		font-size: 0.78rem;
	}

	.seat strong {
		font-size: 1rem;
	}

	.control-zone {
		display: flex;
		flex-direction: column;
		gap: 18px;
		border-left: 1px solid rgba(248, 242, 228, 0.12);
		padding-left: 24px;
	}

	.brand-lockup {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.mark {
		display: grid;
		width: 44px;
		aspect-ratio: 1;
		place-items: center;
		border-radius: 8px;
		background: #deb45c;
		color: #171611;
		font-weight: 900;
	}

	.target-control {
		display: grid;
		gap: 10px;
	}

	.target-control label {
		font-weight: 800;
	}

	.target-row {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
	}

	.target-row button,
	.actions button {
		min-height: 42px;
		border: 0;
		border-radius: 8px;
		font-weight: 900;
	}

	.target-row button {
		background: rgba(248, 242, 228, 0.12);
		color: #f8f2e4;
	}

	.target-row .chosen,
	.primary {
		background: #deb45c;
		color: #171611;
	}

	input {
		width: 100%;
		min-height: 44px;
		border: 1px solid rgba(248, 242, 228, 0.2);
		border-radius: 8px;
		padding: 0 12px;
		background: rgba(20, 18, 12, 0.52);
		color: #f8f2e4;
		font-weight: 800;
	}

	.standings {
		display: grid;
		gap: 8px;
	}

	.standings article {
		display: grid;
		grid-template-columns: 32px 1fr auto;
		align-items: center;
		gap: 10px;
		border: 1px solid rgba(248, 242, 228, 0.12);
		border-radius: 8px;
		padding: 10px;
		background: rgba(14, 13, 9, 0.46);
	}

	.standings span {
		display: grid;
		width: 28px;
		aspect-ratio: 1;
		place-items: center;
		border-radius: 999px;
		background: rgba(222, 180, 92, 0.16);
		color: #f5df9f;
		font-weight: 900;
	}

	.standings div {
		min-width: 0;
	}

	.standings strong,
	.standings small {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		margin-top: auto;
	}

	.secondary {
		background: rgba(248, 242, 228, 0.12);
		color: #f8f2e4;
	}

	@media (max-width: 900px) {
		.shell {
			grid-template-columns: 1fr;
			padding: 16px;
		}

		.control-zone {
			border-left: 0;
			border-top: 1px solid rgba(248, 242, 228, 0.12);
			padding: 18px 0 0;
		}

		.felt {
			min-height: 560px;
		}
	}

	@media (max-width: 560px) {
		.topbar {
			align-items: start;
			flex-direction: column;
		}

		h1 {
			font-size: 1.65rem;
		}

		.felt {
			min-height: 500px;
			border-radius: 12px;
		}

		.turn-ring {
			inset: 10px;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 10px;
		}

		.seat {
			padding: 9px;
		}

		.cards {
			min-height: 88px;
		}

		.cards :global(.card-face) {
			margin-left: -14px;
		}
	}
</style>
