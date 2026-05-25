<script lang="ts">
	import CardFace from '$lib/components/CardFace.svelte';
	import { cardCode } from '$lib/game/cards';
	import { canBeat, evaluateCombo } from '$lib/game/hands';
	import {
		LOCAL_SCENARIOS,
		loadLocalScenario,
		type LocalScenarioId
	} from '$lib/game/local-scenarios';
	import {
		comboLabel,
		createInitialLocalGame,
		getActivePlayer,
		playCards,
		rankLocalPlayers,
		skipActiveTurn,
		startNextRound,
		type LocalPlayer
	} from '$lib/game/local-round';
	import { TARGET_PRESETS } from '$lib/game/scoring';
	import type { Card } from '$lib/game/types';

	const playerCountOptions = [3, 4] as const;
	const initialPlayerCount = 4;
	const initialTarget = 100;
	const suitShort = {
		diamond: 'D',
		club: 'C',
		heart: 'H',
		spade: 'S'
	} as const;

	let target = $state(initialTarget);
	let playerCount = $state<3 | 4>(initialPlayerCount);
	let game = $state(
		createInitialLocalGame({ playerCount: initialPlayerCount, targetScore: initialTarget })
	);
	let selectedCodes = $state<string[]>([]);
	let activeScenarioId = $state<LocalScenarioId | null>(null);

	let activePlayer = $derived(getActivePlayer(game));
	let selectedCards = $derived(
		activePlayer.hand.filter((card) => selectedCodes.includes(cardCode(card)))
	);
	let selectedCombo = $derived(evaluateCombo(selectedCards));
	let selectedCanPlay = $derived(canBeat(game.table.combo, selectedCombo));
	let rankedPlayers = $derived(rankLocalPlayers(game.players));
	let tableOwner = $derived(
		game.table.playedById
			? game.players.find((player) => player.id === game.table.playedById)
			: null
	);
	let selectedLabel = $derived(
		selectedCombo
			? comboLabel(selectedCombo)
			: selectedCards.length > 0
				? 'Invalid combo'
				: 'No cards'
	);
	let canPlaySelection = $derived(
		selectedCards.length > 0 && selectedCanPlay && !game.roundOver && !game.matchOver
	);
	let activeScenario = $derived(
		activeScenarioId ? LOCAL_SCENARIOS.find((scenario) => scenario.id === activeScenarioId) : null
	);

	function toggleCard(card: Card) {
		if (game.roundOver || game.matchOver) {
			return;
		}

		const code = cardCode(card);
		selectedCodes = selectedCodes.includes(code)
			? selectedCodes.filter((selectedCode) => selectedCode !== code)
			: [...selectedCodes, code];
	}

	function handlePlay() {
		const result = playCards(game, game.activePlayerId, selectedCards);
		game = result.state;

		if (result.ok) {
			selectedCodes = [];
		}
	}

	function handleSkip() {
		const result = skipActiveTurn(game, game.activePlayerId);
		game = result.state;
		selectedCodes = [];
	}

	function handleNextRound() {
		game = startNextRound(game);
		selectedCodes = [];
	}

	function handleNewMatch(nextPlayerCount = playerCount, nextTarget = target) {
		playerCount = nextPlayerCount;
		target = nextTarget;
		game = createInitialLocalGame({ playerCount: nextPlayerCount, targetScore: nextTarget });
		selectedCodes = [];
		activeScenarioId = null;
	}

	function setTarget(nextTarget: number) {
		handleNewMatch(playerCount, nextTarget);
	}

	function setPlayerCount(nextPlayerCount: 3 | 4) {
		handleNewMatch(nextPlayerCount, target);
	}

	function handleScenario(scenarioId: LocalScenarioId) {
		const loaded = loadLocalScenario(scenarioId, target);
		game = loaded.state;
		playerCount = loaded.state.players.length as 3 | 4;
		selectedCodes = loaded.selectedCardCodes;
		activeScenarioId = loaded.scenario.id;
	}

	function playerStatus(player: LocalPlayer): string {
		if (player.finished) return 'Finished';
		if (player.id === game.activePlayerId) return 'Turn';
		if (game.skippedPlayerIds.includes(player.id)) return 'Skipped';
		return 'Waiting';
	}

	function shortCode(card: Card): string {
		return `${card.rank}${suitShort[card.suit]}`;
	}
</script>

<svelte:head>
	<title>Kartu Tongkrongan</title>
	<meta
		name="description"
		content="Local gameplay prototype for Kartu Tongkrongan custom card rules."
	/>
</svelte:head>

<main class="playtest-shell">
	<section class="game-zone" aria-label="Local test table">
		<header class="topbar">
			<div>
				<p class="eyebrow">Local Test Table</p>
				<h1>Kartu Tongkrongan</h1>
			</div>
			<div class="round-pill">Round {game.roundNumber}</div>
		</header>

		<section class="felt" aria-label="Meja permainan">
			<div class="turn-ring" aria-label="Urutan giliran">
				{#each game.players as player (player.id)}
					<article
						class:active={player.id === game.activePlayerId && !game.roundOver}
						class:finished={player.finished}
						class="seat"
					>
						<span>{playerStatus(player)}</span>
						<strong>{player.name}</strong>
						<small>{player.hand.length} cards / {player.score} pts</small>
					</article>
				{/each}
			</div>

			<div class="center-pile">
				<p>{game.table.combo ? 'Last combo' : 'Fresh table'}</p>
				{#if game.table.cards.length > 0}
					<div class="pile-cards" aria-label="Kartu tengah">
						{#each game.table.cards as card (cardCode(card))}
							<CardFace {card} />
						{/each}
					</div>
				{:else}
					<div class="empty-pile">OPEN</div>
				{/if}
				<strong>{comboLabel(game.table.combo)}</strong>
				{#if tableOwner}
					<small>by {tableOwner.name}</small>
				{/if}
			</div>
		</section>

		<section class="hand-panel" aria-label="Active player hand">
			<div class="hand-header">
				<div>
					<p class="eyebrow">Active hand</p>
					<h2>{activePlayer.name}</h2>
				</div>
				<div class:bad={!selectedCanPlay && selectedCards.length > 0} class="combo-readout">
					<span>{selectedCards.length} selected</span>
					<strong>{selectedLabel}</strong>
				</div>
			</div>

			<div class="hand-scroll">
				<div class="hand">
					{#each activePlayer.hand as card (cardCode(card))}
						<button
							aria-pressed={selectedCodes.includes(cardCode(card))}
							class:selected={selectedCodes.includes(cardCode(card))}
							class="card-button"
							type="button"
							onclick={() => toggleCard(card)}
						>
							<CardFace {card} selected={selectedCodes.includes(cardCode(card))} />
						</button>
					{/each}
				</div>
			</div>

			<div class="movebar">
				<p>{game.message}</p>
				<div class="move-actions">
					<button disabled={!canPlaySelection} type="button" class="primary" onclick={handlePlay}>
						Play
					</button>
					<button
						disabled={!game.table.combo || game.roundOver || game.matchOver}
						type="button"
						class="secondary"
						onclick={handleSkip}
					>
						Skip
					</button>
					<button
						disabled={!game.roundOver || game.matchOver}
						type="button"
						class="secondary"
						onclick={handleNextRound}
					>
						Next round
					</button>
				</div>
			</div>
		</section>
	</section>

	<aside class="control-zone" aria-label="Testing controls">
		<div class="brand-lockup">
			<span class="mark">KT</span>
			<div>
				<strong>Prototype</strong>
				<small>{playerCount} players / target {target}</small>
			</div>
		</div>

		<div class="setup-block">
			<p class="control-label">Players</p>
			<div class="segmented">
				{#each playerCountOptions as option (option)}
					<button
						class:chosen={playerCount === option}
						type="button"
						onclick={() => setPlayerCount(option)}
					>
						{option}
					</button>
				{/each}
			</div>
		</div>

		<div class="setup-block">
			<p class="control-label">Target poin</p>
			<div class="segmented">
				{#each TARGET_PRESETS as preset (preset)}
					<button class:chosen={target === preset} type="button" onclick={() => setTarget(preset)}>
						{preset}
					</button>
				{/each}
			</div>
			<input
				aria-label="Custom target poin"
				min="10"
				step="5"
				type="number"
				value={target}
				onchange={(event) => setTarget(Number(event.currentTarget.value) || 100)}
			/>
		</div>

		<div class="scenario-block">
			<div>
				<p class="control-label">Scenario loader</p>
				{#if activeScenario}
					<small>{activeScenario.summary}</small>
				{:else}
					<small>Load rare rule states without waiting for random cards.</small>
				{/if}
			</div>
			<div class="scenario-grid">
				{#each LOCAL_SCENARIOS as scenario (scenario.id)}
					<button
						class:chosen={activeScenarioId === scenario.id}
						type="button"
						onclick={() => handleScenario(scenario.id)}
					>
						{scenario.label}
					</button>
				{/each}
			</div>
		</div>

		<div class="standings">
			{#each rankedPlayers as player, index (player.id)}
				<article class:winner={game.matchWinnerId === player.id}>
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
			<button type="button" class="primary" onclick={() => handleNewMatch()}>New match</button>
		</div>

		<div class="log-panel">
			<h2>Log</h2>
			{#each game.log as item, index (`${index}-${item}`)}
				<p>{item}</p>
			{/each}
		</div>

		<div class="debug-hands">
			<h2>Hands</h2>
			{#each game.players as player (player.id)}
				<article>
					<strong>{player.name}</strong>
					<div>
						{#each player.hand as card (cardCode(card))}
							<span>{shortCode(card)}</span>
						{/each}
					</div>
				</article>
			{/each}
		</div>
	</aside>
</main>

<style>
	.playtest-shell {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 360px;
		gap: 24px;
		min-height: 100vh;
		padding: 24px;
	}

	.game-zone,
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

	.eyebrow {
		margin: 0 0 6px;
		color: #d8c492;
		font-size: 0.76rem;
		font-weight: 900;
		text-transform: uppercase;
	}

	h1,
	h2,
	p {
		margin: 0;
	}

	h1 {
		font-size: 2.1rem;
		line-height: 1.05;
	}

	h2 {
		font-size: 1.1rem;
		line-height: 1.1;
	}

	.round-pill {
		border: 1px solid rgba(248, 242, 228, 0.22);
		border-radius: 999px;
		padding: 10px 14px;
		background: rgba(20, 18, 12, 0.42);
		color: #f8f2e4;
		font-weight: 900;
	}

	.felt {
		position: relative;
		display: grid;
		min-height: 510px;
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

	.turn-ring {
		position: absolute;
		inset: 18px;
		display: grid;
		grid-template-columns: repeat(2, minmax(116px, 170px));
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
		border-color: rgba(222, 180, 92, 0.86);
		box-shadow:
			0 10px 22px rgba(0, 0, 0, 0.22),
			0 0 0 2px rgba(222, 180, 92, 0.34);
	}

	.seat.finished {
		border-color: rgba(118, 201, 141, 0.5);
	}

	.seat span,
	.seat small,
	.brand-lockup small,
	.standings small,
	.combo-readout span {
		color: rgba(248, 242, 228, 0.68);
		font-size: 0.78rem;
	}

	.seat strong {
		font-size: 1rem;
	}

	.center-pile {
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: 28px;
		text-align: center;
	}

	.center-pile p {
		color: #d8c492;
		font-size: 0.76rem;
		font-weight: 900;
		text-transform: uppercase;
	}

	.pile-cards {
		display: flex;
		width: min(460px, calc(100vw - 72px));
		min-height: 116px;
		align-items: end;
		justify-content: center;
	}

	.pile-cards :global(.card-face) {
		margin-left: -18px;
	}

	.pile-cards :global(.card-face:first-child) {
		margin-left: 0;
	}

	.empty-pile {
		display: grid;
		width: 150px;
		aspect-ratio: 5 / 3;
		place-items: center;
		border: 1px dashed rgba(248, 242, 228, 0.42);
		border-radius: 8px;
		background: rgba(10, 12, 8, 0.22);
		color: rgba(248, 242, 228, 0.62);
		font-weight: 900;
	}

	.center-pile strong {
		border-radius: 999px;
		padding: 9px 14px;
		background: rgba(11, 11, 8, 0.28);
		color: #f5df9f;
		text-transform: capitalize;
	}

	.center-pile small {
		color: rgba(248, 242, 228, 0.68);
	}

	.hand-panel {
		margin-top: 16px;
		border: 1px solid rgba(248, 242, 228, 0.14);
		border-radius: 12px;
		padding: 14px;
		background: rgba(14, 13, 9, 0.42);
	}

	.hand-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 12px;
	}

	.combo-readout {
		display: grid;
		justify-items: end;
		gap: 2px;
		min-width: 120px;
		border-radius: 8px;
		padding: 9px 11px;
		background: rgba(248, 242, 228, 0.08);
		text-transform: capitalize;
	}

	.combo-readout.bad strong {
		color: #ffb0a5;
	}

	.hand-scroll {
		overflow-x: auto;
		overflow-y: hidden;
		padding: 12px 0 16px;
	}

	.hand {
		display: flex;
		min-width: max-content;
		align-items: end;
		padding-left: 34px;
	}

	.card-button {
		width: 76px;
		height: 106px;
		margin-left: -34px;
		border: 0;
		padding: 0;
		background: transparent;
	}

	.card-button:focus-visible {
		outline: 3px solid #deb45c;
		outline-offset: 4px;
	}

	.card-button.selected {
		z-index: 2;
	}

	.movebar {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px;
		border-top: 1px solid rgba(248, 242, 228, 0.1);
		padding-top: 12px;
	}

	.movebar p {
		min-width: 0;
		color: rgba(248, 242, 228, 0.82);
		font-weight: 700;
	}

	.move-actions,
	.actions {
		display: grid;
		grid-auto-flow: column;
		gap: 8px;
	}

	button {
		min-height: 42px;
		border: 0;
		border-radius: 8px;
		padding: 0 14px;
		font-weight: 900;
	}

	button:disabled {
		cursor: not-allowed;
		opacity: 0.45;
	}

	.primary,
	.segmented .chosen {
		background: #deb45c;
		color: #171611;
	}

	.secondary,
	.segmented button {
		background: rgba(248, 242, 228, 0.12);
		color: #f8f2e4;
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

	.setup-block {
		display: grid;
		gap: 10px;
	}

	.scenario-block {
		display: grid;
		gap: 10px;
		border: 1px solid rgba(248, 242, 228, 0.12);
		border-radius: 8px;
		padding: 12px;
		background: rgba(14, 13, 9, 0.28);
	}

	.scenario-block small {
		display: block;
		margin-top: 4px;
		color: rgba(248, 242, 228, 0.68);
		line-height: 1.35;
	}

	.control-label {
		font-weight: 900;
	}

	.segmented {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}

	.setup-block:first-of-type .segmented {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.scenario-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.scenario-grid button {
		min-height: 48px;
		padding: 8px 10px;
		background: rgba(248, 242, 228, 0.1);
		color: #f8f2e4;
		font-size: 0.84rem;
		line-height: 1.1;
		white-space: normal;
	}

	.scenario-grid .chosen {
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

	.standings,
	.log-panel,
	.debug-hands {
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

	.standings article.winner {
		border-color: rgba(222, 180, 92, 0.8);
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
		grid-auto-flow: row;
	}

	.log-panel,
	.debug-hands {
		border-top: 1px solid rgba(248, 242, 228, 0.1);
		padding-top: 14px;
	}

	.log-panel p {
		border-radius: 8px;
		padding: 9px 10px;
		background: rgba(14, 13, 9, 0.42);
		color: rgba(248, 242, 228, 0.74);
		font-size: 0.86rem;
	}

	.debug-hands article {
		display: grid;
		gap: 6px;
		border-radius: 8px;
		padding: 9px 10px;
		background: rgba(14, 13, 9, 0.34);
	}

	.debug-hands div {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.debug-hands span {
		border-radius: 999px;
		padding: 3px 7px;
		background: rgba(248, 242, 228, 0.1);
		color: rgba(248, 242, 228, 0.72);
		font-size: 0.72rem;
		font-weight: 800;
	}

	@media (max-width: 1040px) {
		.playtest-shell {
			grid-template-columns: 1fr;
			padding: 16px;
		}

		.control-zone {
			border-left: 0;
			border-top: 1px solid rgba(248, 242, 228, 0.12);
			padding: 18px 0 0;
		}
	}

	@media (max-width: 620px) {
		.topbar,
		.hand-header,
		.movebar {
			align-items: start;
			grid-template-columns: 1fr;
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

		.pile-cards {
			min-height: 88px;
		}

		.pile-cards :global(.card-face) {
			margin-left: -14px;
		}

		.combo-readout {
			justify-items: start;
			width: 100%;
		}

		.move-actions {
			grid-auto-flow: row;
			grid-template-columns: repeat(3, minmax(0, 1fr));
			width: 100%;
		}

		.card-button {
			width: 56px;
			height: 80px;
			margin-left: -24px;
		}

		.hand {
			padding-left: 24px;
		}
	}
</style>
