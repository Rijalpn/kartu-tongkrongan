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
		<span class="center-suit">{suitGlyph[card.suit]}</span>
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
		width: var(--card-w, 76px);
		height: calc(var(--card-w, 76px) * 1.4);
		overflow: hidden;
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
		-webkit-font-smoothing: antialiased;
		backface-visibility: hidden;
		contain: layout paint;
		transform-origin: center bottom;
		transform: translate3d(0, 0, 0);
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
		transform: translateY(var(--selected-lift, -12px)) rotate(var(--selected-rotate, -1.2deg))
			scale(var(--selected-scale, 1));
		box-shadow:
			0 18px 34px rgba(8, 22, 14, 0.38),
			0 0 0 3px rgba(222, 180, 92, 0.8);
	}

	.card-face.mini {
		--card-w: 60px;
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
		width: 100%;
		min-width: 0;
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

	.center-suit {
		position: relative;
		z-index: 1;
		max-width: 86%;
		overflow: hidden;
		font-size: 1.95rem;
		line-height: 1;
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

	.mini .center-suit {
		font-size: 1.48rem;
	}

	@media (max-width: 720px) {
		.card-face {
			--card-w: 49px;
			border-radius: 7px;
		}

		.card-face.mini {
			--card-w: 44px;
		}

		.corner {
			top: 5px;
			left: 5px;
			width: 16px;
		}

		.corner strong {
			font-size: 0.72rem;
		}

		.corner span {
			font-size: 0.78rem;
		}

		.bottom {
			inset: auto 5px 5px auto;
		}

		.rank-shadow {
			font-size: 2.45rem;
		}

		.center-suit {
			font-size: 1.16rem;
		}

		.card-face.selected {
			--selected-lift: 0px;
			--selected-rotate: 0deg;
			--selected-scale: 1;
			transform: translate3d(0, 0, 0);
			box-shadow:
				0 8px 18px rgba(8, 22, 14, 0.24),
				0 0 0 2px rgba(222, 180, 92, 0.86),
				0 0 14px rgba(222, 180, 92, 0.2);
		}
	}

	@supports (-webkit-touch-callout: none) {
		@media (max-width: 720px) {
			.card-face {
				--card-w: 47px;
			}
		}
	}
</style>
