<script lang="ts">
	import type { Card, Suit } from '$lib/game/types';

	let {
		card,
		selected = false,
		mini = false
	}: { card: Card; selected?: boolean; mini?: boolean } = $props();

	const suitGlyph: Record<Suit, string> = {
		diamond: '\u2666',
		club: '\u2663',
		heart: '\u2665',
		spade: '\u2660'
	};

	const suitName: Record<Suit, string> = {
		diamond: 'Diamond',
		club: 'Club',
		heart: 'Heart',
		spade: 'Spade'
	};

	const pipCountByRank: Record<Card['rank'], number> = {
		'3': 3,
		'4': 4,
		'5': 5,
		'6': 6,
		'7': 6,
		'8': 6,
		'9': 6,
		'10': 6,
		J: 1,
		Q: 1,
		K: 1,
		A: 1,
		'2': 2
	};

	let pips = $derived(Array.from({ length: pipCountByRank[card.rank] }, (_, index) => index));
</script>

<span
	class:red={card.suit === 'diamond' || card.suit === 'heart'}
	class:selected
	class:mini
	class="card-face"
	aria-label={`${card.rank} ${suitName[card.suit]}`}
>
	<span class="corner">
		<strong>{card.rank}</strong>
		<span aria-label={suitName[card.suit]}>{suitGlyph[card.suit]}</span>
	</span>
	<span class="center" aria-hidden="true">
		<span class="rank-shadow">{card.rank}</span>
		<span class="pip-grid">
			{#each pips as index (`${card.rank}-${card.suit}-${index}`)}
				<i>{suitGlyph[card.suit]}</i>
			{/each}
		</span>
	</span>
	<span class="corner bottom">
		<strong>{card.rank}</strong>
		<span>{suitGlyph[card.suit]}</span>
	</span>
</span>

<style>
	.card-face {
		position: relative;
		display: block;
		flex: 0 0 auto;
		aspect-ratio: 5 / 7;
		width: 76px;
		border: 1px solid rgba(24, 22, 18, 0.22);
		border-radius: 10px;
		background:
			linear-gradient(155deg, rgba(255, 255, 255, 0.98), rgba(235, 231, 219, 0.98)),
			linear-gradient(90deg, rgba(23, 21, 17, 0.05) 1px, transparent 1px), #f8f3e8;
		background-size:
			auto,
			12px 12px,
			auto;
		color: #171511;
		box-shadow:
			0 13px 28px rgba(0, 0, 0, 0.24),
			inset 0 0 0 3px rgba(255, 255, 255, 0.62),
			inset 0 -10px 18px rgba(67, 48, 30, 0.08);
		font-family:
			Inter,
			ui-sans-serif,
			system-ui,
			-apple-system,
			BlinkMacSystemFont,
			'Segoe UI',
			sans-serif;
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			filter 160ms ease;
		will-change: transform;
	}

	.card-face::before {
		position: absolute;
		inset: 5px;
		border: 1px solid rgba(23, 21, 17, 0.12);
		border-radius: 7px;
		content: '';
		pointer-events: none;
	}

	.card-face.selected {
		filter: saturate(1.08);
		transform: translateY(-12px) rotate(-1.2deg);
		box-shadow:
			0 18px 34px rgba(8, 22, 14, 0.38),
			0 0 0 3px rgba(222, 180, 92, 0.8);
	}

	.card-face.mini {
		width: 60px;
		border-radius: 8px;
	}

	.red {
		color: #c72d32;
	}

	.corner {
		position: absolute;
		top: 8px;
		left: 8px;
		z-index: 2;
		display: grid;
		gap: 0;
		width: 22px;
		text-align: center;
		line-height: 1;
	}

	.corner strong {
		font-size: 0.92rem;
	}

	.corner span {
		font-size: 0.98rem;
	}

	.bottom {
		inset: auto 8px 8px auto;
		transform: rotate(180deg);
	}

	.center {
		position: relative;
		display: grid;
		height: 100%;
		overflow: hidden;
		place-items: center;
	}

	.rank-shadow {
		position: absolute;
		color: rgba(23, 21, 17, 0.045);
		font-size: 3.5rem;
		font-weight: 950;
		letter-spacing: 0;
		line-height: 1;
	}

	.pip-grid {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 2px 7px;
		width: 42%;
		justify-items: center;
		font-size: 1.15rem;
		line-height: 1;
	}

	.pip-grid i {
		font-style: normal;
	}

	.pip-grid i:only-child,
	.pip-grid i:first-child:nth-last-child(1) {
		grid-column: 1 / -1;
		font-size: 2.1rem;
	}

	.mini .corner {
		top: 6px;
		left: 6px;
		width: 18px;
	}

	.mini .corner strong {
		font-size: 0.76rem;
	}

	.mini .corner span {
		font-size: 0.82rem;
	}

	.mini .bottom {
		inset: auto 6px 6px auto;
	}

	.mini .rank-shadow {
		font-size: 2.6rem;
	}

	.mini .pip-grid {
		gap: 1px 5px;
		font-size: 0.92rem;
	}

	@media (max-width: 720px) {
		.card-face {
			width: 58px;
			border-radius: 7px;
		}

		.card-face.mini {
			width: 48px;
		}

		.corner {
			top: 6px;
			left: 6px;
			width: 18px;
		}

		.corner strong {
			font-size: 0.78rem;
		}

		.rank-shadow {
			font-size: 2.8rem;
		}

		.pip-grid {
			gap: 1px 5px;
			font-size: 0.86rem;
		}
	}
</style>
