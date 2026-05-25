import type { PlayerId, PlayerStanding } from './types';

export const TARGET_PRESETS = [50, 100, 150] as const;
export const FINISH_POINTS = [3, 2, 1, 0] as const;
export const BOMB_POINTS = 5;

export const MATCH_TITLES = ['Champions', 'Arsenal DNA', 'medioker', 'Cacing'] as const;

export function scoreFinishOrder(finishOrder: PlayerId[]): Map<PlayerId, number> {
	const scores = new Map<PlayerId, number>();

	finishOrder.forEach((playerId, index) => {
		scores.set(playerId, FINISH_POINTS[index] ?? 0);
	});

	return scores;
}

export function rankStandings(standings: PlayerStanding[]): PlayerStanding[] {
	return [...standings].sort((left, right) => {
		if (right.score !== left.score) {
			return right.score - left.score;
		}

		return left.latestFinishPosition - right.latestFinishPosition;
	});
}
