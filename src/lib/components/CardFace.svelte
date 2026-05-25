<script lang="ts">
	import type { Card, Suit } from '$lib/game/types';

	let { card, selected = false }: { card: Card; selected?: boolean } = $props();

	const suitGlyph: Record<Suit, string> = {
		diamond: '♦',
		club: '♣',
		heart: '♥',
		spade: '♠'
	};

	const suitName: Record<Suit, string> = {
		diamond: 'Diamond',
		club: 'Club',
		heart: 'Heart',
		spade: 'Spade'
	};
</script>

<span
	class:red={card.suit === 'diamond' || card.suit === 'heart'}
	class:selected
	class="card-face"
	aria-label={`${card.rank} ${suitName[card.suit]}`}
>
	<span class="corner">
		<strong>{card.rank}</strong>
		<span aria-label={suitName[card.suit]}>{suitGlyph[card.suit]}</span>
	</span>
	<span class="center" aria-hidden="true">{suitGlyph[card.suit]}</span>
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
		width: 74px;
		border: 1px solid rgba(24, 22, 18, 0.22);
		border-radius: 8px;
		background:
			linear-gradient(145deg, rgba(255, 255, 255, 0.92), rgba(241, 238, 230, 0.98)), #f7f3e8;
		color: #171511;
		box-shadow:
			0 10px 24px rgba(0, 0, 0, 0.22),
			inset 0 0 0 3px rgba(255, 255, 255, 0.55);
		font-family:
			Inter,
			ui-sans-serif,
			system-ui,
			-apple-system,
			BlinkMacSystemFont,
			'Segoe UI',
			sans-serif;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.card-face.selected {
		transform: translateY(-10px);
		box-shadow:
			0 18px 30px rgba(8, 22, 14, 0.35),
			0 0 0 3px rgba(222, 180, 92, 0.8);
	}

	.red {
		color: #b82e2e;
	}

	.corner {
		position: absolute;
		top: 8px;
		left: 8px;
		display: grid;
		gap: 0;
		width: 20px;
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
		display: grid;
		height: 100%;
		place-items: center;
		font-size: 2rem;
	}

	@media (max-width: 720px) {
		.card-face {
			width: 54px;
			border-radius: 7px;
		}

		.corner {
			top: 6px;
			left: 6px;
			width: 18px;
		}

		.corner strong {
			font-size: 0.78rem;
		}

		.center {
			font-size: 1.55rem;
		}
	}
</style>
