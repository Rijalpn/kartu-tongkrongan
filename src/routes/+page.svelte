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
		type LocalPlayer,
		type LocalTablePlay
	} from '$lib/game/local-round';
	import { TARGET_PRESETS } from '$lib/game/scoring';
	import type { Card } from '$lib/game/types';

	type ScreenMode = 'setup' | 'table';
	type DrawerMode = 'standings' | 'log' | null;

	const playerCountOptions = [3, 4] as const;
	const initialPlayerCount = 4;
	const initialTarget = 100;
	const hiddenCardCountAt = 5;
	const dealTargets = [
		{ x: '-36vw', y: '-19vh', rotate: '-10deg' },
		{ x: '34vw', y: '-18vh', rotate: '11deg' },
		{ x: '-36vw', y: '22vh', rotate: '8deg' },
		{ x: '34vw', y: '22vh', rotate: '-8deg' }
	] as const;

	let target = $state(initialTarget);
	let playerCount = $state<3 | 4>(initialPlayerCount);
	let game = $state(
		createInitialLocalGame({ playerCount: initialPlayerCount, targetScore: initialTarget })
	);
	let selectedCodes = $state<string[]>([]);
	let activeScenarioId = $state<LocalScenarioId | null>(null);
	let isDealing = $state(false);
	let screenMode = $state<ScreenMode>('setup');
	let drawerMode = $state<DrawerMode>(null);

	let activePlayer = $derived(getActivePlayer(game));
	let selectedCards = $derived(
		activePlayer.hand.filter((card) => selectedCodes.includes(cardCode(card)))
	);
	let selectedCombo = $derived(evaluateCombo(selectedCards));
	let selectedCanPlay = $derived(canBeat(game.table.combo, selectedCombo));
	let rankedPlayers = $derived(rankLocalPlayers(game.players));
	let orderedPlayers = $derived(
		game.order
			.map((playerId) => game.players.find((player) => player.id === playerId))
			.filter((player): player is LocalPlayer => Boolean(player))
	);
	let tableHistory = $derived(game.table.history);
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
		if (game.roundOver || game.matchOver || isDealing) {
			return;
		}

		const code = cardCode(card);
		selectedCodes = selectedCodes.includes(code)
			? selectedCodes.filter((selectedCode) => selectedCode !== code)
			: [...selectedCodes, code];
	}

	function handlePlay() {
		if (isDealing) {
			return;
		}

		const result = playCards(game, game.activePlayerId, selectedCards);
		game = result.state;

		if (result.ok) {
			selectedCodes = [];
		}
	}

	function handleSkip() {
		if (isDealing) {
			return;
		}

		const result = skipActiveTurn(game, game.activePlayerId);
		game = result.state;
		selectedCodes = [];
	}

	function handleNextRound() {
		if (isDealing || !game.roundOver || game.matchOver) {
			return;
		}

		isDealing = true;
		selectedCodes = [];
		activeScenarioId = null;

		window.setTimeout(() => {
			game = startNextRound(game);
			isDealing = false;
		}, 920);
	}

	function resetLocalGame(nextPlayerCount = playerCount, nextTarget = target) {
		if (isDealing) {
			return;
		}

		playerCount = nextPlayerCount;
		target = nextTarget;
		game = createInitialLocalGame({ playerCount: nextPlayerCount, targetScore: nextTarget });
		selectedCodes = [];
		activeScenarioId = null;
		drawerMode = null;
	}

	function setTarget(nextTarget: number) {
		resetLocalGame(playerCount, nextTarget);
	}

	function setPlayerCount(nextPlayerCount: 3 | 4) {
		resetLocalGame(nextPlayerCount, target);
	}

	function startRoom() {
		resetLocalGame(playerCount, target);
		screenMode = 'table';
	}

	function backToSetup() {
		if (isDealing) {
			return;
		}

		screenMode = 'setup';
		drawerMode = null;
		selectedCodes = [];
	}

	function handleScenario(scenarioId: LocalScenarioId) {
		if (isDealing) {
			return;
		}

		const loaded = loadLocalScenario(scenarioId, target);
		game = loaded.state;
		playerCount = loaded.state.players.length as 3 | 4;
		selectedCodes = loaded.selectedCardCodes;
		activeScenarioId = loaded.scenario.id;
		screenMode = 'table';
		drawerMode = null;
	}

	function playerStatus(player: LocalPlayer): string {
		if (player.finished) return 'Finished';
		if (player.id === game.activePlayerId) return 'Turn';
		if (game.skippedPlayerIds.includes(player.id)) return 'Skipped';
		return 'Waiting';
	}

	function playerName(playerId: string): string {
		return game.players.find((player) => player.id === playerId)?.name ?? playerId;
	}

	function publicCardStat(player: LocalPlayer): string {
		if (player.finished) {
			return `finished / ${player.score} pts`;
		}

		if (player.hand.length <= hiddenCardCountAt) {
			return `cards hidden / ${player.score} pts`;
		}

		return `${player.hand.length} cards / ${player.score} pts`;
	}

	function tablePlayKey(play: LocalTablePlay, index: number): string {
		return `${index}-${play.playedById}-${play.cards.map(cardCode).join('-')}`;
	}

	function seatStyle(index: number, total: number): string {
		const positions =
			total === 3
				? [
						{ column: '1', row: '1', justify: 'start', align: 'start' },
						{ column: '2', row: '1', justify: 'end', align: 'start' },
						{ column: '1 / 3', row: '2', justify: 'center', align: 'end' }
					]
				: [
						{ column: '1', row: '1', justify: 'start', align: 'start' },
						{ column: '2', row: '1', justify: 'end', align: 'start' },
						{ column: '2', row: '2', justify: 'end', align: 'end' },
						{ column: '1', row: '2', justify: 'start', align: 'end' }
					];
		const position = positions[index] ?? positions[0];

		return `--seat-order: ${index}; grid-column: ${position.column}; grid-row: ${position.row}; justify-self: ${position.justify}; align-self: ${position.align};`;
	}

	function openDrawer(nextDrawerMode: Exclude<DrawerMode, null>) {
		drawerMode = drawerMode === nextDrawerMode ? null : nextDrawerMode;
	}

	function dealStyle(index: number): string {
		const targetPosition = dealTargets[index] ?? dealTargets[0];

		return `--deal-index: ${index}; --deal-x: ${targetPosition.x}; --deal-y: ${targetPosition.y}; --deal-r: ${targetPosition.rotate};`;
	}
</script>

<svelte:head>
	<title>Kartu Tongkrongan</title>
	<meta
		name="description"
		content="Local gameplay prototype for Kartu Tongkrongan custom card rules."
	/>
</svelte:head>

{#if screenMode === 'setup'}
	<main class="setup-shell">
		<section class="setup-board" aria-label="Room setup">
			<div class="brand-lockup setup-brand">
				<span class="mark">KT</span>
				<div>
					<p class="eyebrow">Local Prototype</p>
					<h1>Kartu Tongkrongan</h1>
				</div>
			</div>

			<div class="setup-grid">
				<section class="setup-panel" aria-label="Room settings">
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
								<button
									class:chosen={target === preset}
									type="button"
									onclick={() => setTarget(preset)}
								>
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

					<button type="button" class="primary start-button" onclick={startRoom}>Start room</button>
				</section>

				<section class="setup-panel" aria-label="Rule test scenarios">
					<div class="scenario-block">
						<div>
							<p class="control-label">Scenario loader</p>
							{#if activeScenario}
								<small>{activeScenario.summary}</small>
							{:else}
								<small>Local shortcuts for rule testing.</small>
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
				</section>
			</div>
		</section>
	</main>
{:else}
	<main class:dealing={isDealing} class="table-shell">
		<header class="topbar table-topbar">
			<div>
				<p class="eyebrow">Local Test Table</p>
				<h1>Kartu Tongkrongan</h1>
			</div>
			<div class="table-actions" aria-label="Match panels">
				<button type="button" class="icon-button" onclick={() => openDrawer('standings')}
					>Rank</button
				>
				<button type="button" class="icon-button" onclick={() => openDrawer('log')}>Log</button>
				<button disabled={isDealing} type="button" class="icon-button" onclick={backToSetup}>
					Room
				</button>
				<div class="round-pill">Round {game.roundNumber}</div>
			</div>
		</header>

		<section class="felt" aria-label="Meja permainan">
			<div class="turn-ring" aria-label="Urutan giliran">
				{#each orderedPlayers as player, index (player.id)}
					<article
						class:active={player.id === game.activePlayerId && !game.roundOver}
						class:finished={player.finished}
						class="seat"
						style={seatStyle(index, orderedPlayers.length)}
					>
						<span class="seat-status"><i></i>{playerStatus(player)}</span>
						<strong>{player.name}</strong>
						<small class:masked={player.hand.length <= hiddenCardCountAt && !player.finished}
							>{publicCardStat(player)}</small
						>
					</article>
				{/each}
			</div>

			<div class="center-pile">
				<p>{tableHistory.length > 0 ? 'Table stack' : 'Fresh table'}</p>
				{#if tableHistory.length > 0}
					<div class="pile-track" aria-label="Kartu yang sudah keluar">
						{#each tableHistory as play, index (tablePlayKey(play, index))}
							<article
								class:latest={index === tableHistory.length - 1}
								class="pile-play"
								style={`--pile-order: ${index}`}
							>
								<div class="pile-cards" aria-label={`Kartu ${comboLabel(play.combo)}`}>
									{#each play.cards as card (`${index}-${cardCode(card)}`)}
										<CardFace {card} mini={tableHistory.length > 2} />
									{/each}
								</div>
								<div class="pile-meta">
									<strong>{comboLabel(play.combo)}</strong>
									<small>{playerName(play.playedById)}</small>
								</div>
							</article>
						{/each}
					</div>
				{:else}
					<div class="empty-pile">OPEN</div>
				{/if}
				<strong class="current-combo">{comboLabel(game.table.combo)}</strong>
				{#if tableOwner}
					<small>by {tableOwner.name}</small>
				{/if}
			</div>

			{#if isDealing}
				<div class="deal-overlay" aria-live="polite">
					<div class="deck-stack" aria-hidden="true">
						<span></span>
						<span></span>
						<span></span>
					</div>
					{#each orderedPlayers as player, index (player.id)}
						<span class="deal-card" style={dealStyle(index)}></span>
					{/each}
					<strong>Shuffling deck</strong>
				</div>
			{/if}
		</section>

		<section class:disabled={isDealing} class="hand-panel" aria-label="Active player hand">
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
							disabled={isDealing}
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
					<button
						disabled={!canPlaySelection || isDealing}
						type="button"
						class="primary"
						onclick={handlePlay}
					>
						Play
					</button>
					<button
						disabled={!game.table.combo || game.roundOver || game.matchOver || isDealing}
						type="button"
						class="secondary"
						onclick={handleSkip}
					>
						Skip
					</button>
					<button
						disabled={!game.roundOver || game.matchOver || isDealing}
						type="button"
						class="secondary"
						onclick={handleNextRound}
					>
						Next
					</button>
				</div>
			</div>
		</section>

		{#if drawerMode}
			<div class="drawer-backdrop">
				<button
					type="button"
					class="drawer-dismiss"
					aria-label="Close panel"
					onclick={() => (drawerMode = null)}
				></button>
				<div
					class="match-drawer"
					aria-label={drawerMode === 'standings' ? 'Standings' : 'Log'}
					aria-modal="true"
					role="dialog"
				>
					<header>
						<h2>{drawerMode === 'standings' ? 'Standings' : 'Log'}</h2>
						<button type="button" class="icon-button" onclick={() => (drawerMode = null)}
							>Close</button
						>
					</header>

					{#if drawerMode === 'standings'}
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
					{:else}
						<div class="log-panel">
							{#each game.log as item, index (`${index}-${item}`)}
								<p>{item}</p>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		{/if}
	</main>
{/if}

<style>
	.setup-shell,
	.table-shell {
		min-height: 100vh;
		padding: 18px;
	}

	.setup-shell {
		display: grid;
		place-items: center;
	}

	.setup-board {
		display: grid;
		width: min(920px, 100%);
		gap: 20px;
	}

	.setup-grid {
		display: grid;
		grid-template-columns: minmax(0, 0.95fr) minmax(280px, 1.05fr);
		gap: 16px;
	}

	.setup-panel,
	.hand-panel,
	.match-drawer {
		border: 1px solid rgba(248, 242, 228, 0.14);
		border-radius: 12px;
		background:
			linear-gradient(145deg, rgba(20, 20, 15, 0.82), rgba(12, 16, 12, 0.58)), rgba(14, 13, 9, 0.44);
		box-shadow: 0 18px 36px rgba(0, 0, 0, 0.16);
	}

	.setup-panel {
		display: grid;
		align-content: start;
		gap: 18px;
		padding: 16px;
	}

	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		margin-bottom: 16px;
	}

	.table-topbar {
		margin-inline: auto;
		max-width: 1440px;
	}

	.eyebrow {
		margin: 0 0 6px;
		color: #e5c976;
		font-size: 0.76rem;
		font-weight: 950;
		text-transform: uppercase;
	}

	h1,
	h2,
	p {
		margin: 0;
	}

	h1 {
		font-size: 2.18rem;
		line-height: 1.02;
	}

	h2 {
		font-size: 1.1rem;
		line-height: 1.1;
	}

	.table-actions {
		display: flex;
		align-items: center;
		justify-content: end;
		gap: 8px;
	}

	.round-pill,
	.icon-button {
		border: 1px solid rgba(248, 242, 228, 0.22);
		border-radius: 999px;
		background: rgba(18, 17, 13, 0.54);
		color: #f8f2e4;
		font-weight: 950;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
	}

	.round-pill {
		padding: 10px 15px;
	}

	.icon-button {
		min-height: 40px;
		padding: 0 13px;
	}

	.felt {
		position: relative;
		display: grid;
		width: min(1440px, 100%);
		min-height: 545px;
		margin-inline: auto;
		overflow: hidden;
		border: 1px solid rgba(248, 242, 228, 0.2);
		border-radius: 18px;
		background:
			linear-gradient(90deg, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
			linear-gradient(0deg, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
			linear-gradient(145deg, #205a3b 0%, #163b27 47%, #101b16 100%);
		background-size:
			28px 28px,
			28px 28px,
			auto;
		box-shadow:
			inset 0 0 0 12px rgba(9, 10, 8, 0.25),
			inset 0 0 70px rgba(0, 0, 0, 0.2),
			0 24px 60px rgba(0, 0, 0, 0.28);
		place-items: center;
	}

	.felt::before {
		position: absolute;
		inset: 12px;
		border: 1px solid rgba(229, 201, 118, 0.12);
		border-radius: 13px;
		content: '';
		pointer-events: none;
	}

	.turn-ring {
		position: absolute;
		inset: 20px;
		display: grid;
		grid-template-columns: repeat(2, minmax(128px, 190px));
		grid-template-rows: repeat(2, minmax(82px, auto));
		justify-content: space-between;
		align-content: space-between;
		pointer-events: none;
	}

	.seat {
		display: grid;
		gap: 5px;
		min-width: 0;
		border: 1px solid rgba(248, 242, 228, 0.14);
		border-radius: 8px;
		padding: 12px;
		background:
			linear-gradient(160deg, rgba(21, 23, 18, 0.88), rgba(12, 14, 11, 0.66)), rgba(14, 13, 9, 0.68);
		box-shadow:
			0 12px 24px rgba(0, 0, 0, 0.24),
			inset 0 1px 0 rgba(255, 255, 255, 0.05);
		animation: seat-in 320ms ease both;
		animation-delay: calc(var(--seat-order) * 55ms);
	}

	.seat.active {
		border-color: rgba(229, 201, 118, 0.92);
		box-shadow:
			0 12px 24px rgba(0, 0, 0, 0.24),
			0 0 0 2px rgba(229, 201, 118, 0.28),
			0 0 24px rgba(229, 201, 118, 0.18);
	}

	.seat.finished {
		border-color: rgba(118, 201, 141, 0.5);
	}

	.seat-status {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.seat-status i {
		width: 7px;
		aspect-ratio: 1;
		border-radius: 999px;
		background: rgba(248, 242, 228, 0.34);
	}

	.seat.active .seat-status i {
		background: #e5c976;
		box-shadow: 0 0 12px rgba(229, 201, 118, 0.55);
	}

	.seat span,
	.seat small,
	.standings small,
	.combo-readout span {
		color: rgba(248, 242, 228, 0.7);
		font-size: 0.78rem;
	}

	.seat small.masked {
		color: rgba(248, 242, 228, 0.56);
		font-weight: 850;
	}

	.seat strong {
		overflow: hidden;
		font-size: 1.05rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.center-pile {
		z-index: 1;
		display: grid;
		width: min(720px, calc(100vw - 72px));
		justify-items: center;
		gap: 10px;
		padding: 34px 24px;
		text-align: center;
	}

	.center-pile p {
		color: #e5c976;
		font-size: 0.76rem;
		font-weight: 950;
		text-transform: uppercase;
	}

	.pile-track {
		display: flex;
		width: 100%;
		max-width: 700px;
		min-height: 160px;
		align-items: end;
		gap: 12px;
		overflow-x: auto;
		overflow-y: hidden;
		padding: 14px 8px 18px;
		scrollbar-width: thin;
	}

	.pile-play {
		display: grid;
		flex: 0 0 auto;
		min-width: 156px;
		justify-items: center;
		gap: 8px;
		border: 1px solid rgba(248, 242, 228, 0.1);
		border-radius: 8px;
		padding: 10px 10px 8px;
		background: rgba(11, 12, 9, 0.34);
		box-shadow: 0 12px 24px rgba(0, 0, 0, 0.2);
		animation: pile-enter 220ms ease both;
		animation-delay: calc(var(--pile-order) * 45ms);
	}

	.pile-play.latest {
		border-color: rgba(229, 201, 118, 0.45);
		background: rgba(26, 24, 15, 0.52);
	}

	.pile-cards {
		display: flex;
		min-height: 92px;
		align-items: end;
		justify-content: center;
		padding-left: 24px;
	}

	.pile-cards :global(.card-face) {
		margin-left: -24px;
	}

	.pile-cards :global(.card-face:first-child) {
		margin-left: 0;
	}

	.pile-meta {
		display: grid;
		justify-items: center;
		gap: 2px;
		text-transform: capitalize;
	}

	.pile-meta strong,
	.current-combo {
		border-radius: 999px;
		padding: 8px 12px;
		background: rgba(11, 11, 8, 0.34);
		color: #f5df9f;
		text-transform: capitalize;
	}

	.pile-meta strong {
		padding: 5px 10px;
		font-size: 0.82rem;
	}

	.center-pile small,
	.pile-meta small {
		color: rgba(248, 242, 228, 0.68);
	}

	.empty-pile {
		display: grid;
		width: 156px;
		aspect-ratio: 5 / 3;
		place-items: center;
		border: 1px dashed rgba(248, 242, 228, 0.42);
		border-radius: 8px;
		background: rgba(10, 12, 8, 0.24);
		color: rgba(248, 242, 228, 0.62);
		font-weight: 950;
	}

	.deal-overlay {
		position: absolute;
		inset: 0;
		z-index: 5;
		display: grid;
		overflow: hidden;
		place-items: center;
		background:
			linear-gradient(115deg, rgba(13, 18, 14, 0.72), rgba(12, 12, 9, 0.32)), rgba(9, 11, 8, 0.32);
	}

	.deal-overlay strong {
		position: absolute;
		bottom: 28px;
		border-radius: 999px;
		padding: 9px 14px;
		background: rgba(9, 10, 8, 0.58);
		color: #f5df9f;
		font-size: 0.86rem;
		text-transform: uppercase;
	}

	.deck-stack,
	.deal-card {
		position: absolute;
		width: 72px;
		aspect-ratio: 5 / 7;
		border-radius: 9px;
	}

	.deck-stack {
		display: grid;
		place-items: center;
	}

	.deck-stack span,
	.deal-card {
		grid-area: 1 / 1;
		border: 1px solid rgba(248, 242, 228, 0.24);
		background:
			linear-gradient(135deg, rgba(255, 255, 255, 0.14) 0 10%, transparent 10% 20%),
			linear-gradient(45deg, rgba(13, 17, 13, 0.36) 0 25%, transparent 25% 50%),
			linear-gradient(145deg, #d7b157, #7b2633 48%, #111710);
		background-size:
			14px 14px,
			18px 18px,
			auto;
		box-shadow:
			0 16px 28px rgba(0, 0, 0, 0.32),
			inset 0 0 0 4px rgba(255, 255, 255, 0.1);
	}

	.deck-stack span:nth-child(1) {
		transform: rotate(-8deg) translate(-5px, 1px);
		animation: deck-shuffle-a 560ms ease-in-out infinite alternate;
	}

	.deck-stack span:nth-child(2) {
		transform: rotate(4deg) translate(4px, -2px);
		animation: deck-shuffle-b 560ms ease-in-out infinite alternate;
	}

	.deck-stack span:nth-child(3) {
		transform: rotate(0deg);
	}

	.deal-card {
		top: 50%;
		left: 50%;
		opacity: 0;
		animation: deal-fly 860ms cubic-bezier(0.2, 0.72, 0.18, 1) both;
		animation-delay: calc(var(--deal-index) * 90ms);
	}

	.hand-panel {
		width: min(1440px, 100%);
		margin: 14px auto 0;
		padding: 14px;
		transition: opacity 160ms ease;
	}

	.hand-panel.disabled {
		opacity: 0.72;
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
		min-width: 128px;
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
		padding: 20px 2px 18px;
		scrollbar-width: thin;
	}

	.hand-scroll::-webkit-scrollbar,
	.pile-track::-webkit-scrollbar {
		height: 8px;
	}

	.hand-scroll::-webkit-scrollbar-thumb,
	.pile-track::-webkit-scrollbar-thumb {
		border-radius: 999px;
		background: rgba(248, 242, 228, 0.22);
	}

	.hand {
		display: flex;
		min-width: max-content;
		align-items: end;
		gap: 8px;
		padding-inline: 6px;
	}

	.card-button {
		width: 78px;
		height: 109px;
		border: 0;
		padding: 0;
		background: transparent;
		transition:
			transform 150ms ease,
			filter 150ms ease;
	}

	.card-button:hover:not(:disabled) {
		filter: brightness(1.04);
		transform: translateY(-4px);
	}

	.card-button:focus-visible {
		outline: 3px solid #e5c976;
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
		color: rgba(248, 242, 228, 0.84);
		font-weight: 760;
		line-height: 1.35;
	}

	.move-actions {
		display: grid;
		grid-auto-flow: column;
		gap: 8px;
	}

	button {
		min-height: 42px;
		border: 0;
		border-radius: 8px;
		padding: 0 14px;
		font-weight: 950;
		transition:
			transform 140ms ease,
			background-color 140ms ease,
			opacity 140ms ease;
	}

	button:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	button:disabled {
		cursor: not-allowed;
		opacity: 0.45;
	}

	.primary,
	.segmented .chosen {
		background: #e5c05f;
		color: #171611;
	}

	.secondary,
	.segmented button {
		background: rgba(248, 242, 228, 0.12);
		color: #f8f2e4;
	}

	.brand-lockup {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.setup-brand {
		align-items: end;
	}

	.mark {
		display: grid;
		width: 44px;
		aspect-ratio: 1;
		place-items: center;
		border-radius: 8px;
		background: linear-gradient(145deg, #e5c05f, #bd893c);
		color: #171611;
		font-weight: 950;
	}

	.setup-brand .mark {
		width: 56px;
	}

	.setup-block {
		display: grid;
		gap: 10px;
	}

	.scenario-block {
		display: grid;
		gap: 10px;
	}

	.scenario-block small {
		display: block;
		margin-top: 4px;
		color: rgba(248, 242, 228, 0.68);
		line-height: 1.35;
	}

	.control-label {
		font-weight: 950;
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
		background: #e5c05f;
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
		font-weight: 850;
	}

	.start-button {
		width: 100%;
		min-height: 48px;
	}

	.standings,
	.log-panel {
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
		border-color: rgba(229, 201, 118, 0.8);
	}

	.standings span {
		display: grid;
		width: 28px;
		aspect-ratio: 1;
		place-items: center;
		border-radius: 999px;
		background: rgba(229, 201, 118, 0.16);
		color: #f5df9f;
		font-weight: 950;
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

	.log-panel {
		border-top: 1px solid rgba(248, 242, 228, 0.1);
		padding-top: 14px;
	}

	.log-panel p {
		border-radius: 8px;
		padding: 9px 10px;
		background: rgba(14, 13, 9, 0.42);
		color: rgba(248, 242, 228, 0.74);
		font-size: 0.86rem;
		line-height: 1.35;
	}

	.drawer-backdrop {
		position: fixed;
		inset: 0;
		z-index: 20;
		display: grid;
		place-items: end;
		background: rgba(7, 9, 7, 0.56);
		padding: 16px;
	}

	.drawer-dismiss {
		position: absolute;
		inset: 0;
		min-height: 0;
		border: 0;
		border-radius: 0;
		padding: 0;
		background: transparent;
	}

	.drawer-dismiss:hover {
		transform: none;
	}

	.match-drawer {
		position: relative;
		z-index: 1;
		display: grid;
		width: min(380px, 100%);
		max-height: min(620px, calc(100vh - 32px));
		gap: 12px;
		overflow-y: auto;
		padding: 14px;
	}

	.match-drawer header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}

	@keyframes pile-enter {
		from {
			opacity: 0;
			transform: translateY(14px) scale(0.98);
		}
		to {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes seat-in {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@keyframes deck-shuffle-a {
		to {
			transform: rotate(-14deg) translate(-10px, 2px);
		}
	}

	@keyframes deck-shuffle-b {
		to {
			transform: rotate(11deg) translate(8px, -3px);
		}
	}

	@keyframes deal-fly {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.78) rotate(0deg);
		}
		16% {
			opacity: 1;
		}
		72% {
			opacity: 1;
			transform: translate(calc(-50% + var(--deal-x)), calc(-50% + var(--deal-y))) scale(0.9)
				rotate(var(--deal-r));
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--deal-x)), calc(-50% + var(--deal-y))) scale(0.86)
				rotate(var(--deal-r));
		}
	}

	@media (max-width: 1080px) {
		.center-pile {
			width: min(720px, calc(100vw - 48px));
		}
	}

	@media (max-width: 680px) {
		.setup-shell,
		.table-shell {
			padding: 10px;
		}

		.setup-grid {
			grid-template-columns: 1fr;
		}

		.setup-board {
			align-self: start;
			padding-top: 8px;
		}

		.setup-brand {
			align-items: center;
		}

		.setup-brand .mark {
			width: 48px;
		}

		.table-topbar,
		.hand-header,
		.movebar {
			align-items: start;
			grid-template-columns: 1fr;
			flex-direction: column;
		}

		h1 {
			font-size: 1.68rem;
		}

		.table-actions {
			display: grid;
			grid-template-columns: repeat(4, minmax(0, 1fr));
			width: 100%;
		}

		.icon-button,
		.round-pill {
			min-width: 0;
			padding: 8px 12px;
			text-align: center;
		}

		.felt {
			min-height: 470px;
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

		.seat strong {
			font-size: 0.95rem;
		}

		.seat span,
		.seat small {
			font-size: 0.68rem;
		}

		.center-pile {
			width: 100%;
			max-width: 100%;
			padding: 112px 8px 86px;
		}

		.pile-track {
			min-height: 128px;
			padding-inline: 2px;
		}

		.pile-play {
			min-width: 126px;
			padding: 8px;
		}

		.pile-cards {
			min-height: 78px;
			padding-left: 18px;
		}

		.pile-cards :global(.card-face) {
			margin-left: -18px;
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
			width: 62px;
			height: 87px;
		}

		.hand {
			gap: 8px;
			padding-inline: 4px;
		}

		.hand-scroll {
			padding-top: 18px;
			padding-bottom: 14px;
		}

		.deck-stack,
		.deal-card {
			width: 58px;
		}

		.drawer-backdrop {
			align-items: end;
			padding: 10px;
		}

		.match-drawer {
			width: 100%;
			max-height: 70vh;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		*,
		*::before,
		*::after {
			animation-duration: 1ms !important;
			animation-iteration-count: 1 !important;
			scroll-behavior: auto !important;
			transition-duration: 1ms !important;
		}
	}
</style>
