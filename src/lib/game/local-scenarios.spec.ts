import { describe, expect, it } from 'vitest';
import { cardCode } from './cards';
import { canBeat, evaluateCombo } from './hands';
import { LOCAL_SCENARIOS, loadLocalScenario } from './local-scenarios';
import { playCards, skipActiveTurn } from './local-round';

describe('local scenario loader', () => {
	it('loads every scenario with a valid active player and table state', () => {
		for (const scenario of LOCAL_SCENARIOS) {
			const loaded = loadLocalScenario(scenario.id, 100);
			const activePlayer = loaded.state.players.find(
				(player) => player.id === loaded.state.activePlayerId
			);

			expect(activePlayer, scenario.id).toBeDefined();
			expect(loaded.state.table.combo, scenario.id).toBeTruthy();
			expect(loaded.state.table.history, scenario.id).toHaveLength(1);
			expect(loaded.state.players).toHaveLength(4);
			expect(loaded.state.targetScore).toBe(100);
		}
	});

	it('preselects legal winning cards for direct-play scenarios', () => {
		const directPlayScenarios = LOCAL_SCENARIOS.filter(
			(scenario) => scenario.id !== 'waris-finished-owner'
		);

		for (const scenario of directPlayScenarios) {
			const loaded = loadLocalScenario(scenario.id, 100);
			const activePlayer = loaded.state.players.find(
				(player) => player.id === loaded.state.activePlayerId
			);
			const selectedCards =
				activePlayer?.hand.filter((card) => loaded.selectedCardCodes.includes(cardCode(card))) ??
				[];
			const combo = evaluateCombo(selectedCards);

			expect(selectedCards.length, scenario.id).toBeGreaterThan(0);
			expect(combo, scenario.id).toBeTruthy();
			expect(canBeat(loaded.state.table.combo, combo), scenario.id).toBe(true);
		}
	});

	it('plays the four-kind scenario over a full house without ending the round by itself', () => {
		const loaded = loadLocalScenario('four-kind-top', 100);
		const activePlayer = loaded.state.players.find(
			(player) => player.id === loaded.state.activePlayerId
		);
		const selectedCards =
			activePlayer?.hand.filter((card) => loaded.selectedCardCodes.includes(cardCode(card))) ?? [];

		const result = playCards(loaded.state, loaded.state.activePlayerId, selectedCards);

		expect(result.ok).toBe(true);
		expect(result.state.table.combo?.kind).toBe('fourOfAKind');
		expect(result.state.table.cards).toHaveLength(5);
		expect(result.state.table.history).toHaveLength(2);
		expect(result.state.roundOver).toBe(false);
	});

	it('lets the waris scenario refresh after all remaining players skip', () => {
		const loaded = loadLocalScenario('waris-finished-owner', 100);

		const afterRaka = skipActiveTurn(loaded.state, 'p2').state;
		const afterDimas = skipActiveTurn(afterRaka, 'p3').state;
		const afterBima = skipActiveTurn(afterDimas, 'p4').state;

		expect(afterBima.table.combo).toBeNull();
		expect(afterBima.table.history).toHaveLength(0);
		expect(afterBima.activePlayerId).toBe('p2');
		expect(afterBima.message).toContain('waris');
	});
});
