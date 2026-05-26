<script lang="ts">
	import { onMount } from 'svelte';
	import CardFace from '$lib/components/CardFace.svelte';
	import { cardCode } from '$lib/game/cards';
	import { canBeat, evaluateCombo } from '$lib/game/hands';
	import {
		comboLabel,
		createInitialLocalGame,
		getActivePlayer,
		rankLocalPlayers,
		type LocalGameState,
		type LocalPlayer,
		type LocalTablePlay
	} from '$lib/game/local-round';
	import { TARGET_PRESETS } from '$lib/game/scoring';
	import type { Card } from '$lib/game/types';

	type ScreenMode = 'auth' | 'home' | 'room' | 'table';
	type AuthMode = 'choice' | 'register' | 'login';
	type DrawerMode = 'standings' | 'log' | 'room' | null;
	type RoomStatus = 'Lobby' | 'Playing';

	type UserProfile = {
		id: string;
		email: string;
		username: string;
		avatar: string;
		title: string;
		gamesPlayed: number;
	};

	type RoomPlayer = {
		name: string;
		avatar: string;
		title: string;
		status: 'Master' | 'Ready' | 'Waiting' | 'Bot';
		score: number;
	};

	type RoomInfo = {
		code: string;
		masterName: string;
		masterUserId: string;
		playerCount: 3 | 4;
		occupiedSeats: number;
		targetScore: number;
		roundsPlayed: number;
		totalMoves: number;
		status: RoomStatus;
		players: RoomPlayer[];
	};

	type AuthResponse = {
		user?: UserProfile | null;
		error?: string;
	};

	type FriendSearchResult = UserProfile & {
		relationship: 'sent' | 'incoming' | 'friend' | null;
	};

	type FriendSearchResponse = {
		users?: FriendSearchResult[];
		error?: string;
	};

	type FriendRequestResponse = {
		user?: FriendSearchResult;
		error?: string;
	};

	type FriendRequestItem = {
		id: string;
		user: UserProfile;
	};

	type FriendRequestsResponse = {
		incoming?: FriendRequestItem[];
		sent?: FriendRequestItem[];
		friends?: UserProfile[];
		error?: string;
	};

	type RoomResponse = {
		room?: RoomInfo;
		error?: string;
	};

	type GameResponse = {
		room?: RoomInfo;
		game?: LocalGameState;
		userPlayerId?: string;
		error?: string;
	};

	type AccountResponse = {
		user?: UserProfile;
		error?: string;
	};

	type TalkThread = {
		id: string;
		friend: UserProfile;
		lastMessage: {
			body: string;
			senderName: string;
			createdAt: string;
		} | null;
	};

	type TalkReaction = {
		reaction: string;
		count: number;
		reactedByMe: boolean;
	};

	type TalkMessage = {
		id: string;
		body: string;
		createdAt: string;
		sender: UserProfile;
		replyTo: {
			id: string;
			body: string;
			senderName: string;
		} | null;
		reactions: TalkReaction[];
	};

	type TalkThreadsResponse = {
		threads?: TalkThread[];
		thread?: TalkThread;
		error?: string;
	};

	type TalkMessagesResponse = {
		thread?: {
			id: string;
			friend: UserProfile | null;
		};
		messages?: TalkMessage[];
		error?: string;
	};

	const playerCountOptions = [3, 4] as const;
	const initialPlayerCount = 4;
	const initialTarget = 100;
	const hiddenCardCountAt = 5;
	const skeletonRows = [0, 1, 2] as const;
	const talkReactionOptions = [
		{ id: 'heart', icon: '\u2764\ufe0f', label: 'Love' },
		{ id: 'laugh', icon: '\ud83d\ude02', label: 'Haha' },
		{ id: 'fire', icon: '\ud83d\udd25', label: 'Fire' },
		{ id: 'clap', icon: '\ud83d\udc4f', label: 'Nice' }
	] as const;
	const dealTargets = [
		{ x: '-36vw', y: '-19vh', rotate: '-10deg' },
		{ x: '34vw', y: '-18vh', rotate: '11deg' },
		{ x: '-36vw', y: '22vh', rotate: '8deg' },
		{ x: '34vw', y: '22vh', rotate: '-8deg' }
	] as const;

	let screenMode = $state<ScreenMode>('auth');
	let authMode = $state<AuthMode>('choice');
	let registerStep = $state<'credentials' | 'username'>('credentials');
	let authEmail = $state('');
	let authPassword = $state('');
	let authConfirmPassword = $state('');
	let authName = $state('');
	let authError = $state('');
	let authLoading = $state(false);
	let profile = $state<UserProfile | null>(null);

	let target = $state(initialTarget);
	let playerCount = $state<3 | 4>(initialPlayerCount);
	let joinCode = $state('');
	let currentRoom = $state<RoomInfo | null>(null);
	let roomLoading = $state(false);
	let roomNotice = $state('');
	let roomPollHandle = $state<number | null>(null);
	let gamePollHandle = $state<number | null>(null);
	let selfPlayerId = $state<string | null>(null);
	let gameSyncing = $state(false);

	let game = $state(
		createInitialLocalGame({ playerCount: initialPlayerCount, targetScore: initialTarget })
	);
	let selectedCodes = $state<string[]>([]);
	let isDealing = $state(false);
	let drawerMode = $state<DrawerMode>(null);
	let friendPanelOpen = $state(false);
	let socialPanelMode = $state<'add' | 'list'>('add');
	let friendSearch = $state('');
	let friendNotice = $state('');
	let friendLoading = $state(false);
	let friendInboxLoading = $state(false);
	let friendRequestingId = $state<string | null>(null);
	let friendResults = $state<FriendSearchResult[]>([]);
	let friendIncoming = $state<FriendRequestItem[]>([]);
	let friendSent = $state<FriendRequestItem[]>([]);
	let friendList = $state<UserProfile[]>([]);
	let friendPollHandle = $state<number | null>(null);
	let profileMenuOpen = $state(false);
	let profilePanelOpen = $state(false);
	let profileUsername = $state('');
	let profileCurrentPassword = $state('');
	let profileNewPassword = $state('');
	let profileConfirmPassword = $state('');
	let profileNotice = $state('');
	let profileSaving = $state(false);
	let talkspaceOpen = $state(false);
	let talkThreads = $state<TalkThread[]>([]);
	let talkMessages = $state<TalkMessage[]>([]);
	let activeTalkThreadId = $state<string | null>(null);
	let talkInput = $state('');
	let talkNotice = $state('');
	let talkLoading = $state(false);
	let talkSending = $state(false);
	let talkReplyTo = $state<TalkMessage | null>(null);
	let talkPollHandle = $state<number | null>(null);
	let roomShareNotice = $state('');
	let pendingJoinCode = $state('');

	let activePlayer = $derived(getActivePlayer(game));
	let selfPlayer = $derived(
		(selfPlayerId ? game.players.find((player) => player.id === selfPlayerId) : null) ??
			activePlayer
	);
	let selectedCards = $derived(
		selfPlayer.hand.filter((card) => selectedCodes.includes(cardCode(card)))
	);
	let selectedCombo = $derived(evaluateCombo(selectedCards));
	let selectedCanPlay = $derived(canBeat(game.table.combo, selectedCombo));
	let isMyTurn = $derived(
		selfPlayer.id === game.activePlayerId && !game.roundOver && !game.matchOver
	);
	let rankedPlayers = $derived(rankLocalPlayers(game.players));
	let orderedPlayers = $derived(
		game.order
			.map((playerId) => game.players.find((player) => player.id === playerId))
			.filter((player): player is LocalPlayer => Boolean(player))
	);
	let tableHistory = $derived(game.table.history);
	let tableOwner = $derived(
		game.table.playedById
			? game.players.find((playerItem) => playerItem.id === game.table.playedById)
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
		selectedCards.length > 0 && selectedCanPlay && isMyTurn && !gameSyncing
	);
	let isRoomMaster = $derived(
		Boolean(profile && currentRoom && profile.id === currentRoom.masterUserId)
	);
	let roomPlayers = $derived(
		currentRoom?.status === 'Playing' && screenMode === 'table'
			? game.players.map(
					(playerItem, index): RoomPlayer => ({
						name: playerItem.name,
						avatar: avatarForName(playerItem.name, index),
						title: playerItem.title,
						status: playerItem.id === game.activePlayerId && !game.roundOver ? 'Ready' : 'Waiting',
						score: playerItem.score
					})
				)
			: (currentRoom?.players ?? [])
	);
	let visibleRoundsPlayed = $derived(
		currentRoom
			? Math.max(currentRoom.roundsPlayed, game.roundOver ? game.roundNumber : game.roundNumber - 1)
			: 0
	);
	let drawerTitle = $derived(
		drawerMode === 'standings' ? 'Standings' : drawerMode === 'room' ? 'Room info' : 'Log'
	);
	let friendBadge = $derived(friendIncoming.length);
	let activeTalkThread = $derived(
		activeTalkThreadId ? talkThreads.find((thread) => thread.id === activeTalkThreadId) : null
	);
	let activeTalkFriend = $derived(
		activeTalkThread?.friend ??
			(talkMessages.length > 0
				? talkMessages.find((message) => message.sender.id !== profile?.id)?.sender
				: null)
	);

	onMount(() => {
		pendingJoinCode = new URLSearchParams(window.location.search).get('room')?.toUpperCase() ?? '';
		void restoreSession();

		return () => {
			stopFriendPolling();
			stopRoomPolling();
			stopGamePolling();
			stopTalkPolling();
		};
	});

	async function restoreSession() {
		const result = await callAuth('/api/auth/me');

		if (result.user) {
			setProfile(result.user);
		}
	}

	async function submitAuth() {
		if (authLoading) {
			return;
		}

		if (authMode === 'choice') {
			return;
		}

		authError = '';

		if (authMode === 'login') {
			await submitLogin();
			return;
		}

		if (registerStep === 'credentials') {
			submitRegisterCredentials();
			return;
		}

		await submitUsername();
	}

	function submitRegisterCredentials() {
		const email = authEmail.trim().toLowerCase();

		if (!isValidEmail(email)) {
			authError = 'Email belum valid.';
			return;
		}

		if (authPassword.length < 6) {
			authError = 'Password minimal 6 karakter.';
			return;
		}

		if (authPassword !== authConfirmPassword) {
			authError = 'Konfirmasi password belum sama.';
			return;
		}

		registerStep = 'username';
		authError = '';
	}

	async function submitLogin() {
		const email = authEmail.trim().toLowerCase();

		if (!isValidEmail(email)) {
			authError = 'Email belum valid.';
			return;
		}

		if (authPassword.length < 6) {
			authError = 'Password minimal 6 karakter.';
			return;
		}

		authLoading = true;
		const result = await callAuth('/api/auth/login', {
			method: 'POST',
			body: JSON.stringify({ email, password: authPassword })
		});
		authLoading = false;

		if (result.error || !result.user) {
			authError = result.error ?? 'Login gagal.';
			return;
		}

		setProfile(result.user);
	}

	async function submitUsername() {
		const username = authName.trim().replace(/\s+/g, ' ');

		if (username.length < 3) {
			authError = 'Username minimal 3 karakter.';
			return;
		}

		authLoading = true;
		const result = await callAuth('/api/auth/register', {
			method: 'POST',
			body: JSON.stringify({
				email: authEmail.trim().toLowerCase(),
				password: authPassword,
				username
			})
		});
		authLoading = false;

		if (result.error || !result.user) {
			authError = result.error ?? 'Register gagal.';
			return;
		}

		setProfile(result.user);
	}

	function setProfile(user: UserProfile) {
		profile = user;
		profileUsername = user.username;
		if (pendingJoinCode) {
			joinCode = pendingJoinCode;
			roomNotice = `Kode ${pendingJoinCode} siap di-join.`;
		}
		authError = '';
		screenMode = 'home';
		startFriendPolling();
		void refreshFriendRequests();
	}

	async function callAuth(path: string, init?: RequestInit): Promise<AuthResponse> {
		try {
			const response = await fetch(path, {
				...init,
				headers: {
					'content-type': 'application/json',
					...(init?.headers ?? {})
				}
			});
			const result = (await response.json().catch(() => ({}))) as AuthResponse;

			if (!response.ok) {
				return { error: result.error ?? 'Server auth belum siap.' };
			}

			return result;
		} catch {
			return { error: 'Koneksi auth gagal.' };
		}
	}

	function switchAuthMode(nextAuthMode: AuthMode) {
		authMode = nextAuthMode;
		authError = '';
		registerStep = 'credentials';
	}

	function isValidEmail(email: string): boolean {
		return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
	}

	function avatarForName(name: string, index = 0): string {
		const initials = name
			.replace(/[^a-z0-9]/gi, '')
			.slice(0, 2)
			.toUpperCase();

		return initials || `P${(index % 4) + 1}`;
	}

	async function logout() {
		await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
		stopFriendPolling();
		stopRoomPolling();
		stopGamePolling();
		stopTalkPolling();
		profile = null;
		selfPlayerId = null;
		authName = '';
		authEmail = '';
		authPassword = '';
		authConfirmPassword = '';
		authError = '';
		authMode = 'choice';
		registerStep = 'credentials';
		currentRoom = null;
		selectedCodes = [];
		gameSyncing = false;
		drawerMode = null;
		closeFriendPanel();
		closeProfilePanel();
		closeTalkspace();
		profileMenuOpen = false;
		friendSearch = '';
		friendResults = [];
		friendIncoming = [];
		friendSent = [];
		friendList = [];
		talkThreads = [];
		talkMessages = [];
		screenMode = 'auth';
	}

	async function createRoom() {
		if (!profile) {
			screenMode = 'auth';
			return;
		}

		roomLoading = true;
		roomNotice = '';
		const result = await callRoom('/api/rooms', {
			method: 'POST',
			body: JSON.stringify({ playerCount, targetScore: target })
		});
		roomLoading = false;

		if (result.error || !result.room) {
			roomNotice = result.error ?? 'Room gagal dibuat.';
			return;
		}

		applyRoom(result.room);
		startRoomPolling(result.room.code);
		screenMode = 'room';
	}

	async function joinRoomByCode() {
		if (!profile) {
			screenMode = 'auth';
			return;
		}

		const code = joinCode.trim().toUpperCase();
		if (code.length < 4) {
			roomNotice = 'Kode room belum valid.';
			return;
		}

		roomLoading = true;
		roomNotice = '';
		const result = await callRoom('/api/rooms/join', {
			method: 'POST',
			body: JSON.stringify({ code })
		});
		roomLoading = false;

		if (result.error || !result.room) {
			roomNotice = result.error ?? 'Room gagal dibuka.';
			return;
		}

		applyRoom(result.room);
		startRoomPolling(result.room.code);
		screenMode = 'room';
	}

	async function setTarget(nextTarget: number) {
		target = clampTarget(nextTarget);

		if (currentRoom && isRoomMaster && currentRoom.status === 'Lobby') {
			await updateRoomSettings(currentRoom.playerCount, target);
		}
	}

	async function setPlayerCount(nextPlayerCount: 3 | 4) {
		playerCount = nextPlayerCount;

		if (currentRoom && isRoomMaster && currentRoom.status === 'Lobby') {
			await updateRoomSettings(nextPlayerCount, currentRoom.targetScore);
		}
	}

	function clampTarget(value: number): number {
		if (!Number.isFinite(value)) {
			return initialTarget;
		}

		return Math.max(10, Math.round(value));
	}

	async function openExistingRoom() {
		if (currentRoom) {
			await refreshCurrentRoom();
			startRoomPolling(currentRoom.code);
			if (currentRoom.status === 'Playing') {
				await loadGameState(currentRoom.code);
				startGamePolling(currentRoom.code);
				screenMode = 'table';
			} else {
				screenMode = 'room';
			}
		}
	}

	function applyRoom(room: RoomInfo) {
		currentRoom = room;
		playerCount = room.playerCount;
		target = room.targetScore;
		joinCode = room.code;
	}

	async function updateRoomSettings(nextPlayerCount: 3 | 4, nextTarget: number) {
		if (!currentRoom) return;

		roomLoading = true;
		const result = await callRoom(`/api/rooms/${currentRoom.code}`, {
			method: 'PATCH',
			body: JSON.stringify({ playerCount: nextPlayerCount, targetScore: nextTarget })
		});
		roomLoading = false;

		if (result.error || !result.room) {
			roomNotice = result.error ?? 'Setting room gagal diupdate.';
			return;
		}

		roomNotice = '';
		applyRoom(result.room);
	}

	async function refreshCurrentRoom() {
		if (!currentRoom) return;

		const result = await callRoom(`/api/rooms/${currentRoom.code}`);

		if (result.room) {
			applyRoom(result.room);
			if (result.room.status === 'Playing' && screenMode === 'room') {
				await loadGameState(result.room.code);
				startGamePolling(result.room.code);
				screenMode = 'table';
			}
		}
	}

	function startRoomPolling(code: string) {
		stopRoomPolling();
		roomPollHandle = window.setInterval(() => {
			if (currentRoom?.code === code) {
				void refreshCurrentRoom();
			}
		}, 2500);
	}

	function stopRoomPolling() {
		if (roomPollHandle !== null) {
			window.clearInterval(roomPollHandle);
			roomPollHandle = null;
		}
	}

	async function loadGameState(code = currentRoom?.code) {
		if (!code) return;

		const result = await callGame(`/api/rooms/${code}/game`);

		if (result.game) {
			applyGameResponse(result);
			return;
		}

		if (result.room) {
			applyRoom(result.room);
			if (screenMode === 'table' && result.room.status !== 'Playing') {
				stopGamePolling();
				selectedCodes = [];
				drawerMode = null;
				screenMode = 'room';
				roomNotice = 'Match kembali ke lobby karena pemain keluar.';
			}
		}
	}

	function applyGameResponse(result: GameResponse) {
		if (result.room) {
			applyRoom(result.room);
		}

		if (result.game) {
			game = result.game;
			selfPlayerId = result.userPlayerId ?? selfPlayerId;
			selectedCodes = selectedCodes.filter((code) =>
				(selfPlayerId
					? result.game?.players.find((player) => player.id === selfPlayerId)
					: null
				)?.hand.some((card) => cardCode(card) === code)
			);
		}
	}

	function startGamePolling(code: string) {
		stopGamePolling();
		gamePollHandle = window.setInterval(() => {
			if (currentRoom?.code === code && screenMode === 'table') {
				void loadGameState(code);
			}
		}, 1200);
	}

	function stopGamePolling() {
		if (gamePollHandle !== null) {
			window.clearInterval(gamePollHandle);
			gamePollHandle = null;
		}
	}

	async function callRoom(path: string, init?: RequestInit): Promise<RoomResponse> {
		try {
			const response = await fetch(path, {
				...init,
				headers: {
					...(init?.body ? { 'content-type': 'application/json' } : {}),
					...(init?.headers ?? {})
				}
			});
			const result = (await response.json().catch(() => ({}))) as RoomResponse;

			if (!response.ok) {
				return { error: result.error ?? 'Room service belum siap.' };
			}

			return result;
		} catch {
			return { error: 'Koneksi room gagal.' };
		}
	}

	async function callGame(path: string, init?: RequestInit): Promise<GameResponse> {
		try {
			const response = await fetch(path, {
				...init,
				headers: {
					...(init?.body ? { 'content-type': 'application/json' } : {}),
					...(init?.headers ?? {})
				}
			});
			const result = (await response.json().catch(() => ({}))) as GameResponse;

			if (!response.ok) {
				return {
					error: result.error ?? 'Game sync belum siap.',
					game: result.game,
					room: result.room,
					userPlayerId: result.userPlayerId
				};
			}

			return result;
		} catch {
			return { error: 'Koneksi game gagal.' };
		}
	}

	function openFriendPanel(mode: 'add' | 'list' = 'add') {
		socialPanelMode = mode;
		friendPanelOpen = true;
		friendNotice = '';
		void refreshFriendRequests();
	}

	function closeFriendPanel() {
		friendPanelOpen = false;
		friendNotice = '';
		friendLoading = false;
		friendRequestingId = null;
	}

	function startFriendPolling() {
		stopFriendPolling();
		friendPollHandle = window.setInterval(() => {
			void refreshFriendRequests();
		}, 5000);
	}

	function stopFriendPolling() {
		if (friendPollHandle !== null) {
			window.clearInterval(friendPollHandle);
			friendPollHandle = null;
		}
	}

	async function refreshFriendRequests() {
		if (!profile) return;

		friendInboxLoading = true;
		const result = await callFriend<FriendRequestsResponse>('/api/friends/requests');
		friendInboxLoading = false;

		if (!result.error) {
			friendIncoming = result.incoming ?? [];
			friendSent = result.sent ?? [];
			friendList = result.friends ?? [];
		}
	}

	async function searchFriendByUsername() {
		const username = friendSearch.trim().replace(/\s+/g, ' ');

		if (username.length < 3) {
			friendNotice = 'Username minimal 3 karakter.';
			friendResults = [];
			return;
		}

		if (profile && username.toLowerCase() === profile.username.toLowerCase()) {
			friendNotice = 'Username itu akun kamu sendiri.';
			friendResults = [];
			return;
		}

		friendLoading = true;
		friendNotice = '';
		friendResults = [];

		const result = await callFriend<FriendSearchResponse>(
			`/api/friends/search?username=${encodeURIComponent(username)}`
		);
		friendLoading = false;

		if (result.error) {
			friendNotice = result.error;
			return;
		}

		friendResults = result.users ?? [];
		friendNotice = friendResults.length === 0 ? 'Username belum ketemu.' : '';
	}

	async function requestFriend(user: FriendSearchResult) {
		if (friendRequestingId) return;

		friendRequestingId = user.id;
		friendNotice = '';
		const result = await callFriend<FriendRequestResponse>('/api/friends/requests', {
			method: 'POST',
			body: JSON.stringify({ username: user.username })
		});
		friendRequestingId = null;

		if (result.error) {
			friendNotice = result.error;
			return;
		}

		const updatedUser = result.user ?? { ...user, relationship: 'sent' as const };
		friendResults = friendResults.map((item) => (item.id === user.id ? updatedUser : item));
		friendNotice = `Request ke ${updatedUser.username} terkirim.`;
		void refreshFriendRequests();
	}

	async function respondFriendRequest(requestId: string, action: 'accept' | 'decline') {
		friendRequestingId = requestId;
		const result = await callFriend<{ ok?: boolean; error?: string }>('/api/friends/requests', {
			method: 'PATCH',
			body: JSON.stringify({ requestId, action })
		});
		friendRequestingId = null;

		if (result.error) {
			friendNotice = result.error;
			return;
		}

		friendNotice = action === 'accept' ? 'Friend request diterima.' : 'Friend request ditolak.';
		await refreshFriendRequests();
	}

	async function callFriend<T extends { error?: string }>(
		path: string,
		init?: RequestInit
	): Promise<T> {
		try {
			const response = await fetch(path, {
				...init,
				headers: {
					...(init?.body ? { 'content-type': 'application/json' } : {}),
					...(init?.headers ?? {})
				}
			});
			const result = (await response.json().catch(() => ({}))) as T;

			if (!response.ok) {
				return { error: result.error ?? 'Friend service belum siap.' } as T;
			}

			return result;
		} catch {
			return { error: 'Koneksi friend gagal.' } as T;
		}
	}

	function openTalkspace() {
		talkspaceOpen = true;
		talkNotice = '';
		void refreshTalkThreads();
		startTalkPolling();
	}

	function closeTalkspace() {
		talkspaceOpen = false;
		talkNotice = '';
		talkLoading = false;
		talkSending = false;
		talkReplyTo = null;
		stopTalkPolling();
	}

	function startTalkPolling() {
		stopTalkPolling();
		talkPollHandle = window.setInterval(() => {
			if (talkspaceOpen) {
				void refreshTalkThreads(false);
				if (activeTalkThreadId) {
					void refreshTalkMessages(activeTalkThreadId, false);
				}
			}
		}, 1600);
	}

	function stopTalkPolling() {
		if (talkPollHandle !== null) {
			window.clearInterval(talkPollHandle);
			talkPollHandle = null;
		}
	}

	async function refreshTalkThreads(showLoading = true) {
		if (!profile) return;

		if (showLoading) talkLoading = true;
		const result = await callTalk<TalkThreadsResponse>('/api/talkspace/threads');
		if (showLoading) talkLoading = false;

		if (result.error) {
			talkNotice = result.error;
			return;
		}

		talkThreads = result.threads ?? [];
	}

	async function openTalkThread(thread: TalkThread) {
		if (!profile) return;

		talkLoading = true;
		talkNotice = '';
		let selectedThread = thread;

		if (!thread.id) {
			const result = await callTalk<TalkThreadsResponse>('/api/talkspace/threads', {
				method: 'POST',
				body: JSON.stringify({ userId: thread.friend.id })
			});

			if (result.error || !result.thread) {
				talkLoading = false;
				talkNotice = result.error ?? 'Talkspace gagal dibuka.';
				return;
			}

			selectedThread = result.thread;
			talkThreads = talkThreads.map((item) =>
				item.friend.id === selectedThread.friend.id ? selectedThread : item
			);
		}

		activeTalkThreadId = selectedThread.id;
		await refreshTalkMessages(selectedThread.id, false);
		talkLoading = false;
	}

	async function refreshTalkMessages(threadId: string, showLoading = true) {
		if (showLoading) talkLoading = true;
		const result = await callTalk<TalkMessagesResponse>(
			`/api/talkspace/threads/${threadId}/messages`
		);
		if (showLoading) talkLoading = false;

		if (result.error) {
			talkNotice = result.error;
			return;
		}

		talkMessages = result.messages ?? [];

		if (result.thread?.friend) {
			const hydratedThread: TalkThread = {
				id: result.thread.id,
				friend: result.thread.friend,
				lastMessage:
					talkMessages.length > 0
						? {
								body: talkMessages[talkMessages.length - 1].body,
								senderName: talkMessages[talkMessages.length - 1].sender.username,
								createdAt: talkMessages[talkMessages.length - 1].createdAt
							}
						: null
			};
			talkThreads = upsertTalkThread(talkThreads, hydratedThread);
		}
	}

	async function sendTalkMessage() {
		if (!activeTalkThreadId || talkSending) return;

		const body = talkInput.trim().replace(/\s+/g, ' ');
		if (!body) {
			talkNotice = 'Pesan masih kosong.';
			return;
		}

		talkSending = true;
		talkNotice = '';
		const result = await callTalk<TalkMessagesResponse>(
			`/api/talkspace/threads/${activeTalkThreadId}/messages`,
			{
				method: 'POST',
				body: JSON.stringify({
					body,
					replyToId: talkReplyTo?.id ?? null
				})
			}
		);
		talkSending = false;

		if (result.error) {
			talkNotice = result.error;
			return;
		}

		talkInput = '';
		talkReplyTo = null;
		talkMessages = result.messages ?? talkMessages;
		void refreshTalkThreads(false);
	}

	async function reactTalkMessage(message: TalkMessage, reaction: string) {
		const result = await callTalk<{ ok?: boolean; reaction?: string | null; error?: string }>(
			`/api/talkspace/messages/${message.id}/react`,
			{
				method: 'POST',
				body: JSON.stringify({ reaction })
			}
		);

		if (result.error) {
			talkNotice = result.error;
			return;
		}

		if (activeTalkThreadId) {
			void refreshTalkMessages(activeTalkThreadId, false);
		}
	}

	async function callTalk<T extends { error?: string }>(
		path: string,
		init?: RequestInit
	): Promise<T> {
		try {
			const response = await fetch(path, {
				...init,
				headers: {
					...(init?.body ? { 'content-type': 'application/json' } : {}),
					...(init?.headers ?? {})
				}
			});
			const result = (await response.json().catch(() => ({}))) as T;

			if (!response.ok) {
				return { error: result.error ?? 'Talkspace belum siap.' } as T;
			}

			return result;
		} catch {
			return { error: 'Koneksi Talkspace gagal.' } as T;
		}
	}

	function upsertTalkThread(threads: TalkThread[], thread: TalkThread): TalkThread[] {
		const exists = threads.some((item) => item.friend.id === thread.friend.id);

		if (!exists) {
			return [thread, ...threads];
		}

		return threads.map((item) => (item.friend.id === thread.friend.id ? thread : item));
	}

	function toggleProfileMenu() {
		profileMenuOpen = !profileMenuOpen;
	}

	function openProfilePanel() {
		profileMenuOpen = false;
		profilePanelOpen = true;
		profileUsername = profile?.username ?? '';
		profileCurrentPassword = '';
		profileNewPassword = '';
		profileConfirmPassword = '';
		profileNotice = '';
	}

	function closeProfilePanel() {
		profilePanelOpen = false;
		profileNotice = '';
		profileSaving = false;
		profileCurrentPassword = '';
		profileNewPassword = '';
		profileConfirmPassword = '';
	}

	async function saveProfile() {
		if (!profile || profileSaving) return;

		const username = profileUsername.trim().replace(/\s+/g, ' ');
		if (username.length < 3) {
			profileNotice = 'Username minimal 3 karakter.';
			return;
		}

		if (profileNewPassword || profileConfirmPassword || profileCurrentPassword) {
			if (profileNewPassword.length < 6) {
				profileNotice = 'Password baru minimal 6 karakter.';
				return;
			}

			if (profileNewPassword !== profileConfirmPassword) {
				profileNotice = 'Konfirmasi password belum sama.';
				return;
			}
		}

		profileSaving = true;
		profileNotice = '';
		const result = await callAccount('/api/account', {
			method: 'PATCH',
			body: JSON.stringify({
				username,
				currentPassword: profileCurrentPassword,
				newPassword: profileNewPassword
			})
		});
		profileSaving = false;

		if (result.error || !result.user) {
			profileNotice = result.error ?? 'Profil gagal diupdate.';
			return;
		}

		profile = result.user;
		profileUsername = result.user.username;
		profileCurrentPassword = '';
		profileNewPassword = '';
		profileConfirmPassword = '';
		profileNotice = 'Profil sudah diupdate.';
	}

	async function callAccount(path: string, init?: RequestInit): Promise<AccountResponse> {
		try {
			const response = await fetch(path, {
				...init,
				headers: {
					...(init?.body ? { 'content-type': 'application/json' } : {}),
					...(init?.headers ?? {})
				}
			});
			const result = (await response.json().catch(() => ({}))) as AccountResponse;

			if (!response.ok) {
				return { error: result.error ?? 'Account service belum siap.' };
			}

			return result;
		} catch {
			return { error: 'Koneksi account gagal.' };
		}
	}

	async function leaveRoom() {
		const code = currentRoom?.code;
		if (code) {
			await callRoom(`/api/rooms/${code}/leave`, { method: 'POST' });
		}

		currentRoom = null;
		selectedCodes = [];
		selfPlayerId = null;
		gameSyncing = false;
		drawerMode = null;
		roomNotice = '';
		stopRoomPolling();
		stopGamePolling();
		screenMode = 'home';
	}

	async function shareRoomLink() {
		if (!currentRoom) return;

		const link = `${window.location.origin}/?room=${encodeURIComponent(currentRoom.code)}`;
		roomShareNotice = '';

		try {
			await navigator.clipboard?.writeText(link);
			roomShareNotice = 'Link room sudah dicopy.';
		} catch {
			roomShareNotice = link;
		}

		window.setTimeout(() => {
			if (roomShareNotice) {
				roomShareNotice = '';
			}
		}, 2600);
	}

	async function startMatch() {
		if (!currentRoom) {
			await createRoom();
			return;
		}

		if (currentRoom.status === 'Lobby') {
			roomLoading = true;
			roomNotice = '';
			const result = await callRoom(`/api/rooms/${currentRoom.code}/start`, { method: 'POST' });
			roomLoading = false;

			if (result.error || !result.room) {
				roomNotice = result.error ?? 'Match gagal dimulai.';
				return;
			}

			applyRoom(result.room);
		}

		await loadGameState(currentRoom.code);
		startGamePolling(currentRoom.code);
		screenMode = 'table';
	}

	function toggleCard(card: Card) {
		if (game.roundOver || game.matchOver || isDealing || !isMyTurn) {
			return;
		}

		const code = cardCode(card);
		selectedCodes = selectedCodes.includes(code)
			? selectedCodes.filter((selectedCode) => selectedCode !== code)
			: [...selectedCodes, code];
	}

	async function handlePlay() {
		if (isDealing || gameSyncing || !currentRoom) {
			return;
		}

		gameSyncing = true;
		const result = await callGame(`/api/rooms/${currentRoom.code}/game/play`, {
			method: 'POST',
			body: JSON.stringify({ cards: selectedCards })
		});
		gameSyncing = false;

		if (result.game) {
			applyGameResponse(result);
			selectedCodes = [];
		}

		if (result.error) {
			game = { ...game, message: result.error };
		}
	}

	async function handleSkip() {
		if (isDealing || gameSyncing || !currentRoom) {
			return;
		}

		gameSyncing = true;
		const result = await callGame(`/api/rooms/${currentRoom.code}/game/skip`, { method: 'POST' });
		gameSyncing = false;
		selectedCodes = [];

		if (result.game) {
			applyGameResponse(result);
		}

		if (result.error) {
			game = { ...game, message: result.error };
		}
	}

	function handleNextRound() {
		if (isDealing || gameSyncing || !currentRoom || !game.roundOver || game.matchOver) {
			return;
		}

		isDealing = true;
		gameSyncing = true;
		selectedCodes = [];
		const code = currentRoom.code;

		window.setTimeout(async () => {
			const result = await callGame(`/api/rooms/${code}/game/next-round`, {
				method: 'POST'
			});
			gameSyncing = false;
			if (result.game) {
				applyGameResponse(result);
			}
			if (result.error) {
				game = { ...game, message: result.error };
			}
			isDealing = false;
		}, 920);
	}

	function playerStatus(player: LocalPlayer): string {
		if (player.finished) return 'Finished';
		if (player.id === game.activePlayerId) return 'Turn';
		if (game.skippedPlayerIds.includes(player.id)) return 'Skipped';
		return 'Waiting';
	}

	function playerName(playerId: string): string {
		return game.players.find((playerItem) => playerItem.id === playerId)?.name ?? playerId;
	}

	function publicCardStat(player: LocalPlayer): string {
		if (player.finished) {
			return `finished / ${player.score} pts`;
		}

		const cardCount = player.cardCount ?? player.hand.length;

		if (cardCount <= hiddenCardCountAt) {
			return `cards hidden / ${player.score} pts`;
		}

		return `${cardCount} cards / ${player.score} pts`;
	}

	function tablePlayKey(play: LocalTablePlay, index: number): string {
		return `${index}-${play.playedById}-${play.cards.map(cardCode).join('-')}`;
	}

	function parseServerTime(value: string): Date | null {
		if (!value) return null;

		const isoLike = value.replace(' ', 'T');
		const hasTimezone = /(?:z|[+-]\d{2}:?\d{2})$/i.test(isoLike);
		const normalized = hasTimezone ? isoLike : `${isoLike}Z`;
		const date = new Date(normalized);

		return Number.isNaN(date.getTime()) ? null : date;
	}

	function talkTime(value: string): string {
		const date = parseServerTime(value);
		if (!date) return '';

		return new Intl.DateTimeFormat('id-ID', {
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'Asia/Jakarta'
		}).format(date);
	}

	function talkDateTimeTitle(value: string): string {
		const date = parseServerTime(value);
		if (!date) return '';

		return new Intl.DateTimeFormat('id-ID', {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'Asia/Jakarta'
		}).format(date);
	}

	function talkPreview(thread: TalkThread): string {
		if (!thread.lastMessage) {
			return 'Mulai obrolan.';
		}

		return `${thread.lastMessage.senderName}: ${thread.lastMessage.body}`;
	}

	function reactionCount(message: TalkMessage, reaction: string): number {
		return message.reactions.find((item) => item.reaction === reaction)?.count ?? 0;
	}

	function reactedByMe(message: TalkMessage, reaction: string): boolean {
		return message.reactions.find((item) => item.reaction === reaction)?.reactedByMe ?? false;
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
	<title>Clash Deck</title>
	<meta name="description" content="Clash Deck web room prototype." />
</svelte:head>

{#if screenMode === 'auth'}
	<main class="auth-shell">
		<div class="auth-motion" aria-hidden="true">
			<span class="float-card float-card-a"><i>♠</i></span>
			<span class="float-card float-card-b"><i>♥</i></span>
			<span class="float-chip float-chip-a">♦</span>
			<span class="float-chip float-chip-b">♣</span>
		</div>

		<section class:auth-busy={authLoading} class="auth-panel" aria-label="Login register">
			<div class="brand-lockup setup-brand">
				<img class="brand-logo" src="/clash-deck-logo-ui.jpg" alt="Clash Deck" />
				<div>
					<p class="eyebrow">Clash Deck</p>
					<h1>
						{authMode === 'choice'
							? 'Clash Deck'
							: authMode === 'login'
								? 'Login'
								: registerStep === 'username'
									? 'Buat username'
									: 'Daftar akun'}
					</h1>
				</div>
			</div>

			{#if authMode === 'choice'}
				<div class="auth-choice">
					<div class="choice-deck" aria-hidden="true">
						<span>♠</span>
						<span>♥</span>
						<span>♦</span>
					</div>
					<p>Masuk ke room, cari teman, lalu mulai duel kartu tongkrongan lu.</p>
					<div class="auth-choice-actions">
						<button class="primary" type="button" onclick={() => switchAuthMode('register')}>
							Register
						</button>
						<button class="secondary" type="button" onclick={() => switchAuthMode('login')}>
							Login
						</button>
					</div>
				</div>
			{:else}
				<div class="auth-tabs">
					<button
						class:chosen={authMode === 'register'}
						type="button"
						onclick={() => switchAuthMode('register')}>Register</button
					>
					<button
						class:chosen={authMode === 'login'}
						type="button"
						onclick={() => switchAuthMode('login')}>Login</button
					>
				</div>

				<form class="auth-form" onsubmit={(event) => (event.preventDefault(), submitAuth())}>
					{#if authMode === 'login'}
						<label>
							<span>Email</span>
							<input
								autocomplete="email"
								inputmode="email"
								placeholder="email kamu"
								type="email"
								bind:value={authEmail}
							/>
						</label>

						<label>
							<span>Password</span>
							<input
								autocomplete="current-password"
								placeholder="password kamu"
								type="password"
								bind:value={authPassword}
							/>
						</label>
					{:else if registerStep === 'credentials'}
						<label>
							<span>Email</span>
							<input
								autocomplete="email"
								inputmode="email"
								placeholder="email kamu"
								type="email"
								bind:value={authEmail}
							/>
						</label>

						<label>
							<span>Password</span>
							<input
								autocomplete="new-password"
								placeholder="minimal 6 karakter"
								type="password"
								bind:value={authPassword}
							/>
						</label>

						<label>
							<span>Konfirmasi password</span>
							<input
								autocomplete="new-password"
								placeholder="ulang password"
								type="password"
								bind:value={authConfirmPassword}
							/>
						</label>
					{:else}
						<p class="auth-note">
							Akun sudah siap. Sekarang bikin username yang bakal kelihatan di room.
						</p>

						<label>
							<span>Username</span>
							<input
								autocomplete="username"
								maxlength="18"
								placeholder="input username kamu"
								bind:value={authName}
							/>
						</label>
					{/if}

					{#if authError}
						<p class="form-error">{authError}</p>
					{/if}

					<button class="primary start-button" disabled={authLoading} type="submit">
						{authLoading
							? 'Memproses...'
							: authMode === 'login'
								? 'Masuk'
								: registerStep === 'credentials'
									? 'Register'
									: 'Buat username'}
					</button>
				</form>
			{/if}

			{#if authLoading}
				<div class="auth-loader" aria-live="polite">
					<div class="skeleton-cards" aria-hidden="true">
						<span></span>
						<span></span>
						<span></span>
					</div>
					<div class="skeleton-copy" aria-hidden="true">
						<span></span>
						<span></span>
					</div>
				</div>
			{/if}
		</section>
	</main>
{:else if screenMode === 'home'}
	<main class="home-shell">
		<header class="app-header">
			<div class="brand-lockup">
				<img class="brand-logo" src="/clash-deck-logo-ui.jpg" alt="Clash Deck" />
				<div>
					<p class="eyebrow">Main Menu</p>
					<h1>Clash Deck</h1>
				</div>
			</div>
			<div class="header-actions">
				<button type="button" class="friend-trigger talk-trigger" onclick={openTalkspace}>
					<span aria-hidden="true"><i>TK</i><i>..</i></span>
					Talkspace
				</button>
				<button type="button" class="friend-trigger" onclick={() => openFriendPanel('add')}>
					<span aria-hidden="true"><i>♠</i><i>♦</i></span>
					Add Friend
					{#if friendBadge > 0}
						<b>{friendBadge}</b>
					{/if}
				</button>
				<button
					type="button"
					class="friend-trigger friend-list-trigger"
					onclick={() => openFriendPanel('list')}
				>
					<span aria-hidden="true"><i>â™£</i><i>â™¥</i></span>
					Friendlist
					{#if friendList.length > 0}
						<b>{friendList.length}</b>
					{/if}
				</button>
				<div class="profile-menu">
					<button type="button" class="profile-chip" onclick={toggleProfileMenu}>
						<span>{profile?.avatar}</span>
						<strong>{profile?.username}</strong>
						<i aria-hidden="true"></i>
					</button>
					{#if profileMenuOpen}
						<div class="profile-dropdown">
							<button type="button" onclick={openProfilePanel}>Profil akun</button>
							<button type="button" onclick={logout}>Logout</button>
						</div>
					{/if}
				</div>
			</div>
		</header>

		<section class="home-grid" aria-label="Room menu">
			<section class="room-action-panel">
				<div>
					<p class="eyebrow">Master Room</p>
					<h2>Buat Room</h2>
				</div>

				<div class="setup-block">
					<p class="control-label">Pemain</p>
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

				<button
					type="button"
					class="primary start-button create-room-button"
					disabled={roomLoading}
					onclick={createRoom}
				>
					<span>{roomLoading ? 'Connecting...' : 'Create room'}</span>
				</button>
			</section>

			<section class="room-action-panel">
				<div>
					<p class="eyebrow">Join Room</p>
					<h2>Masuk kode</h2>
				</div>
				<label>
					<span>Kode room</span>
					<input
						class="code-input"
						maxlength="6"
						placeholder="CD123"
						value={joinCode}
						oninput={(event) => (joinCode = event.currentTarget.value.toUpperCase())}
					/>
				</label>
				<button
					type="button"
					class="secondary start-button"
					disabled={roomLoading}
					onclick={joinRoomByCode}
				>
					{roomLoading ? 'Joining...' : 'Join room'}
				</button>

				{#if roomNotice}
					<p class="form-error">{roomNotice}</p>
				{/if}

				{#if currentRoom}
					<button type="button" class="room-card" onclick={openExistingRoom}>
						<span>{currentRoom.code}</span>
						<strong>{currentRoom.status}</strong>
						<small>{currentRoom.occupiedSeats} players / target {currentRoom.targetScore}</small>
					</button>
				{/if}
			</section>
		</section>

		{#if talkspaceOpen}
			<div class="friend-layer talk-layer">
				<button
					type="button"
					class="friend-layer-dismiss"
					aria-label="Close Talkspace"
					onclick={closeTalkspace}
				></button>
				<div class="talk-panel" aria-label="Talkspace" aria-modal="true" role="dialog">
					<header class="talk-head">
						<div>
							<p class="eyebrow">Talkspace</p>
							<h2>{activeTalkFriend ? activeTalkFriend.username : 'Chat teman'}</h2>
						</div>
						<button type="button" class="icon-button" onclick={closeTalkspace}>Close</button>
					</header>

					<div class="talk-body">
						<aside class="talk-sidebar">
							<div class="talk-orbit" aria-hidden="true">
								<span></span>
								<span></span>
								<span></span>
							</div>
							<div class="request-tray-head">
								<strong>Teman</strong>
								<small>{talkLoading ? 'Syncing' : `${talkThreads.length} chat`}</small>
							</div>
							<div class:syncing={talkLoading} class="talk-thread-list">
								{#if talkLoading && talkThreads.length === 0}
									<div class="talk-thread-skeleton" aria-live="polite">
										{#each skeletonRows as row (row)}
											<article>
												<span></span>
												<div>
													<i></i>
													<b></b>
												</div>
											</article>
										{/each}
									</div>
								{:else if talkThreads.length > 0}
									{#each talkThreads as thread (thread.friend.id)}
										<button
											type="button"
											class:active={Boolean(thread.id && activeTalkThreadId === thread.id)}
											onclick={() => openTalkThread(thread)}
										>
											<span>{thread.friend.avatar}</span>
											<div>
												<strong>{thread.friend.username}</strong>
												<small>{talkPreview(thread)}</small>
											</div>
											{#if thread.lastMessage}
												<time title={talkDateTimeTitle(thread.lastMessage.createdAt)}
													>{talkTime(thread.lastMessage.createdAt)} WIB</time
												>
											{/if}
										</button>
									{/each}
								{:else}
									<p class="request-empty">Belum ada teman buat diajak chat.</p>
								{/if}
							</div>
						</aside>

						<section class="talk-chat">
							{#if activeTalkThreadId}
								<div class="talk-messages" aria-live="polite">
									{#if talkLoading && talkMessages.length === 0}
										<div class="talk-message-skeleton" aria-live="polite">
											{#each skeletonRows as row (row)}
												<article class:mine={row % 2 === 1}>
													<span></span>
													<i></i>
													<b></b>
												</article>
											{/each}
										</div>
									{:else if talkMessages.length > 0}
										{#each talkMessages as message (message.id)}
											<article class:mine={message.sender.id === profile?.id} class="talk-message">
												<div class="talk-bubble">
													<div class="talk-meta">
														<strong>{message.sender.username}</strong>
														<time title={talkDateTimeTitle(message.createdAt)}
															>{talkTime(message.createdAt)} WIB</time
														>
													</div>
													{#if message.replyTo}
														<button
															type="button"
															class="reply-chip"
															onclick={() => (talkReplyTo = message)}
														>
															<span>{message.replyTo.senderName}</span>
															<small>{message.replyTo.body}</small>
														</button>
													{/if}
													<p>{message.body}</p>
													<div class="talk-message-actions">
														<button type="button" onclick={() => (talkReplyTo = message)}
															>Reply</button
														>
														<div class="reaction-row">
															{#each talkReactionOptions as reaction (reaction.id)}
																<button
																	type="button"
																	class:active={reactedByMe(message, reaction.id)}
																	aria-label={`${reaction.label} reaction`}
																	title={reaction.label}
																	onclick={() => reactTalkMessage(message, reaction.id)}
																>
																	<span aria-hidden="true">{reaction.icon}</span>
																	{#if reactionCount(message, reaction.id) > 0}
																		<b>{reactionCount(message, reaction.id)}</b>
																	{/if}
																</button>
															{/each}
														</div>
													</div>
												</div>
											</article>
										{/each}
									{:else}
										<div class="talk-empty">
											<div class="chat-cards" aria-hidden="true">
												<span></span>
												<span></span>
												<span></span>
											</div>
											<p>Belum ada pesan. Mulai duluan aja.</p>
										</div>
									{/if}
								</div>

								<form
									class="talk-composer"
									onsubmit={(event) => (event.preventDefault(), sendTalkMessage())}
								>
									{#if talkReplyTo}
										<div class="reply-preview">
											<div>
												<span>Reply ke {talkReplyTo.sender.username}</span>
												<small>{talkReplyTo.body}</small>
											</div>
											<button type="button" onclick={() => (talkReplyTo = null)}>Cancel</button>
										</div>
									{/if}
									<div class="composer-row">
										<input
											autocomplete="off"
											maxlength="500"
											placeholder="tulis pesan..."
											bind:value={talkInput}
										/>
										<button class="primary" disabled={talkSending} type="submit">
											{talkSending ? 'Sending' : 'Send'}
										</button>
									</div>
								</form>
							{:else}
								<div class="talk-empty fill">
									<div class="chat-cards" aria-hidden="true">
										<span></span>
										<span></span>
										<span></span>
									</div>
									<p>Pilih teman dulu buat mulai Talkspace.</p>
								</div>
							{/if}

							{#if talkNotice}
								<p class="friend-notice">{talkNotice}</p>
							{/if}
						</section>
					</div>
				</div>
			</div>
		{/if}

		{#if friendPanelOpen}
			<div class="friend-layer">
				<button
					type="button"
					class="friend-layer-dismiss"
					aria-label="Close add friend"
					onclick={closeFriendPanel}
				></button>
				<div class="friend-panel" aria-label="Add friend panel" aria-modal="true" role="dialog">
					<header>
						<div>
							<p class="eyebrow">Social</p>
							<h2>{socialPanelMode === 'list' ? 'Friendlist' : 'Add Friend'}</h2>
						</div>
						<button type="button" class="icon-button" onclick={closeFriendPanel}>Close</button>
					</header>

					<div class="social-tabs">
						<button
							class:chosen={socialPanelMode === 'add'}
							type="button"
							onclick={() => (socialPanelMode = 'add')}>Cari teman</button
						>
						<button
							class:chosen={socialPanelMode === 'list'}
							type="button"
							onclick={() => (socialPanelMode = 'list')}>Daftar teman</button
						>
					</div>

					{#if socialPanelMode === 'list'}
						<div class="request-tray friendlist-tray">
							<div class="request-tray-head">
								<strong>Teman</strong>
								<small>{friendInboxLoading ? 'Syncing' : `${friendList.length} teman`}</small>
							</div>
							{#if friendList.length > 0}
								<div class="friend-results compact-results">
									{#each friendList as friend (friend.id)}
										<article>
											<span>{friend.avatar}</span>
											<div>
												<strong>{friend.username}</strong>
												<small>{friend.title}</small>
											</div>
											<b class="online-dot">Friend</b>
										</article>
									{/each}
								</div>
							{:else}
								<p class="request-empty">Friendlist masih kosong.</p>
							{/if}
						</div>
					{/if}

					{#if socialPanelMode === 'add'}
						<form
							class="friend-finder"
							onsubmit={(event) => (event.preventDefault(), searchFriendByUsername())}
						>
							<label>
								<span>Cari username</span>
								<input
									autocomplete="off"
									maxlength="18"
									placeholder="ketik username"
									bind:value={friendSearch}
								/>
							</label>
							<button class="primary" disabled={friendLoading} type="submit">
								{friendLoading ? 'Mencari...' : 'Search'}
							</button>
						</form>
					{/if}

					<div class="request-tray">
						<div class="request-tray-head">
							<strong>Request masuk</strong>
							<small
								>{friendInboxLoading
									? 'Syncing'
									: `${friendIncoming.length} masuk / ${friendSent.length} terkirim`}</small
							>
						</div>

						{#if friendIncoming.length > 0}
							<div class="friend-results compact-results">
								{#each friendIncoming as request (request.id)}
									<article>
										<span>{request.user.avatar}</span>
										<div>
											<strong>{request.user.username}</strong>
											<small>{request.user.title}</small>
										</div>
										<button
											type="button"
											class="primary tiny-action"
											disabled={friendRequestingId === request.id}
											onclick={() => respondFriendRequest(request.id, 'accept')}
										>
											Accept
										</button>
										<button
											type="button"
											class="secondary tiny-action"
											disabled={friendRequestingId === request.id}
											onclick={() => respondFriendRequest(request.id, 'decline')}
										>
											Decline
										</button>
									</article>
								{/each}
							</div>
						{:else}
							<p class="request-empty">Belum ada request masuk.</p>
						{/if}
					</div>

					{#if socialPanelMode === 'add' && friendLoading}
						<div class="friend-skeleton" aria-live="polite">
							{#each skeletonRows as row (row)}
								<article>
									<span></span>
									<div>
										<i></i>
										<i></i>
									</div>
									<b></b>
								</article>
							{/each}
						</div>
					{:else if socialPanelMode === 'add' && friendResults.length > 0}
						<div class="friend-results">
							{#each friendResults as friend (friend.id)}
								<article>
									<span>{friend.avatar}</span>
									<div>
										<strong>{friend.username}</strong>
										<small>{friend.title}</small>
									</div>
									<button
										type="button"
										class="secondary tiny-action"
										disabled={friend.relationship !== null || friendRequestingId === friend.id}
										onclick={() => requestFriend(friend)}
									>
										{friendRequestingId === friend.id
											? 'Sending'
											: friend.relationship === 'sent'
												? 'Sent'
												: friend.relationship === 'incoming'
													? 'Incoming'
													: friend.relationship === 'friend'
														? 'Friend'
														: 'Add'}
									</button>
								</article>
							{/each}
						</div>
					{:else if socialPanelMode === 'add'}
						<div class="friend-empty" aria-hidden={!friendNotice}>
							<div class="mini-hand">
								<span>♠</span>
								<span>♥</span>
								<span>♦</span>
							</div>
							<p>{friendNotice || 'Cari username akun yang sudah register.'}</p>
						</div>
					{/if}

					{#if socialPanelMode === 'add' && friendNotice && friendResults.length > 0}
						<p class="friend-notice">{friendNotice}</p>
					{/if}
				</div>
			</div>
		{/if}

		{#if profilePanelOpen}
			<div class="friend-layer profile-layer">
				<button
					type="button"
					class="friend-layer-dismiss"
					aria-label="Close profile"
					onclick={closeProfilePanel}
				></button>
				<div
					class="friend-panel profile-panel"
					aria-label="Profile account"
					aria-modal="true"
					role="dialog"
				>
					<header>
						<div>
							<p class="eyebrow">Account</p>
							<h2>Profil akun</h2>
						</div>
						<button type="button" class="icon-button" onclick={closeProfilePanel}>Close</button>
					</header>

					<div class="profile-summary">
						<span>{profile?.avatar}</span>
						<div>
							<strong>{profile?.username}</strong>
							<small>{profile?.email}</small>
						</div>
					</div>

					<form class="auth-form" onsubmit={(event) => (event.preventDefault(), saveProfile())}>
						<label>
							<span>Username</span>
							<input maxlength="18" bind:value={profileUsername} />
						</label>
						<label>
							<span>Password lama</span>
							<input
								autocomplete="current-password"
								placeholder="isi kalau mau ganti password"
								type="password"
								bind:value={profileCurrentPassword}
							/>
						</label>
						<label>
							<span>Password baru</span>
							<input
								autocomplete="new-password"
								placeholder="minimal 6 karakter"
								type="password"
								bind:value={profileNewPassword}
							/>
						</label>
						<label>
							<span>Konfirmasi password</span>
							<input
								autocomplete="new-password"
								placeholder="ulang password baru"
								type="password"
								bind:value={profileConfirmPassword}
							/>
						</label>
						{#if profileNotice}
							<p class="friend-notice">{profileNotice}</p>
						{/if}
						<button type="submit" class="primary start-button" disabled={profileSaving}>
							{profileSaving ? 'Saving...' : 'Simpan profil'}
						</button>
					</form>
				</div>
			</div>
		{/if}
	</main>
{:else if screenMode === 'room' && currentRoom}
	<main class="room-shell">
		<div class="room-ambient" aria-hidden="true">
			<span></span>
			<span></span>
			<span></span>
		</div>
		<header class="app-header">
			<div class="brand-lockup">
				<img class="brand-logo" src="/clash-deck-logo-ui.jpg" alt="Clash Deck" />
				<div>
					<p class="eyebrow">{isRoomMaster ? 'Master Room' : 'Room'}</p>
					<h1>{currentRoom.code}</h1>
				</div>
			</div>
			<div class="table-actions">
				<button type="button" class="icon-button share-button" onclick={shareRoomLink}>Share</button
				>
				<button type="button" class="icon-button" onclick={() => (screenMode = 'home')}>Menu</button
				>
				<button type="button" class="icon-button" onclick={leaveRoom}>Exit</button>
			</div>
		</header>

		<section class="room-dashboard">
			<section class="room-hero">
				<div>
					<p class="eyebrow">Kode Room</p>
					<strong>{currentRoom.code}</strong>
					<small>{isRoomMaster ? 'Master room aktif' : `Master: ${currentRoom.masterName}`}</small>
					{#if roomShareNotice}
						<small class="share-note">{roomShareNotice}</small>
					{/if}
				</div>
				<div class="room-stats">
					<span>{currentRoom.occupiedSeats}/{currentRoom.playerCount} pemain</span>
					<span>{visibleRoundsPlayed} ronde</span>
					<span>{currentRoom.totalMoves} move</span>
					<span>target {currentRoom.targetScore}</span>
				</div>
				<div class="lobby-motion" aria-hidden="true">
					<span></span>
					<span></span>
					<span></span>
				</div>
			</section>

			<section class="lobby-status">
				<div>
					<p class="eyebrow">Live Lobby</p>
					<h2>{roomLoading ? 'Syncing room...' : 'Menunggu pemain'}</h2>
				</div>
				<p>
					Share kode <strong>{currentRoom.code}</strong>. Seat akan update otomatis saat pemain
					join.
				</p>
			</section>

			<section class="room-action-panel">
				<div>
					<p class="eyebrow">Room Settings</p>
					<h2>{currentRoom.status}</h2>
				</div>

				<div class="setup-block">
					<p class="control-label">Pemain</p>
					<div class="segmented">
						{#each playerCountOptions as option (option)}
							<button
								class:chosen={currentRoom.playerCount === option}
								disabled={!isRoomMaster || currentRoom.status !== 'Lobby'}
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
								class:chosen={currentRoom.targetScore === preset}
								disabled={!isRoomMaster || currentRoom.status !== 'Lobby'}
								type="button"
								onclick={() => setTarget(preset)}
							>
								{preset}
							</button>
						{/each}
					</div>
					<input
						aria-label="Custom target poin"
						disabled={!isRoomMaster || currentRoom.status !== 'Lobby'}
						min="10"
						step="5"
						type="number"
						value={currentRoom.targetScore}
						onchange={(event) => setTarget(Number(event.currentTarget.value) || 100)}
					/>
				</div>

				{#if roomNotice}
					<p class="form-error">{roomNotice}</p>
				{/if}

				<button
					type="button"
					class="primary start-button"
					disabled={roomLoading}
					onclick={startMatch}
				>
					{roomLoading
						? 'Syncing...'
						: currentRoom.status === 'Playing'
							? 'Open match'
							: 'Start match'}
				</button>
			</section>

			<section class="room-action-panel">
				<div>
					<p class="eyebrow">Players</p>
					<h2>{roomPlayers.length} Seat</h2>
				</div>
				<div class="player-list">
					{#each roomPlayers as playerItem, index (`${playerItem.name}-${index}`)}
						<article class:waiting-seat={playerItem.status === 'Waiting'}>
							<span>{playerItem.avatar}</span>
							<div>
								<strong>{playerItem.name}</strong>
								<small>{playerItem.status} / {playerItem.title}</small>
							</div>
							<b>{playerItem.score}</b>
						</article>
					{/each}
				</div>
			</section>
		</section>
	</main>
{:else}
	<main class:dealing={isDealing} class="table-shell">
		<header class="topbar table-topbar">
			<div class="brand-lockup table-brand">
				<img class="brand-logo" src="/clash-deck-logo-ui.jpg" alt="Clash Deck" />
				<div>
					<p class="eyebrow">{currentRoom?.code ?? 'Room'}</p>
					<h1>Clash Deck</h1>
				</div>
			</div>
			<div class="table-actions" aria-label="Match panels">
				<button type="button" class="icon-button" onclick={() => openDrawer('standings')}
					>Rank</button
				>
				<button type="button" class="icon-button" onclick={() => openDrawer('log')}>Log</button>
				<button
					disabled={isDealing}
					type="button"
					class="icon-button"
					onclick={() => openDrawer('room')}>Room</button
				>
				<button disabled={isDealing} type="button" class="icon-button" onclick={leaveRoom}
					>Leave</button
				>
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
					<h2>{selfPlayer.name}</h2>
				</div>
				<div class:bad={!selectedCanPlay && selectedCards.length > 0} class="combo-readout">
					<span>{selectedCards.length} selected</span>
					<strong>{selectedLabel}</strong>
				</div>
			</div>

			<div class="hand-scroll">
				<div class:compact={selfPlayer.hand.length > 8} class="hand">
					{#each selfPlayer.hand as card, index (cardCode(card))}
						<button
							aria-pressed={selectedCodes.includes(cardCode(card))}
							disabled={isDealing || !isMyTurn}
							class:selected={selectedCodes.includes(cardCode(card))}
							class="card-button"
							style={`--card-order: ${index}`}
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
						disabled={!isMyTurn ||
							!game.table.combo ||
							game.roundOver ||
							game.matchOver ||
							isDealing}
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
				<div class="match-drawer" aria-label={drawerTitle} aria-modal="true" role="dialog">
					<header>
						<h2>{drawerTitle}</h2>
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
					{:else if drawerMode === 'room'}
						<div class="room-info-panel">
							<section class="room-code-card">
								<span>Kode Room</span>
								<strong>{currentRoom?.code ?? 'LOCAL'}</strong>
								<small>{currentRoom?.status ?? 'Local test'}</small>
							</section>

							<div class="drawer-stats">
								<article>
									<span>Pemain</span>
									<strong
										>{currentRoom?.occupiedSeats ?? roomPlayers.length}/{currentRoom?.playerCount ??
											game.players.length}</strong
									>
								</article>
								<article>
									<span>Ronde</span>
									<strong>{visibleRoundsPlayed}</strong>
								</article>
								<article>
									<span>Move</span>
									<strong>{currentRoom?.totalMoves ?? game.log.length}</strong>
								</article>
								<article>
									<span>Target</span>
									<strong>{currentRoom?.targetScore ?? target}</strong>
								</article>
							</div>

							<div class="player-list compact-list">
								{#each roomPlayers as playerItem, index (`drawer-${playerItem.name}-${index}`)}
									<article>
										<span>{playerItem.avatar}</span>
										<div>
											<strong>{playerItem.name}</strong>
											<small>{playerItem.status} / {playerItem.title}</small>
										</div>
										<b>{playerItem.score}</b>
									</article>
								{/each}
							</div>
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
	:global(html) {
		-webkit-text-size-adjust: 100%;
	}

	.auth-shell,
	.home-shell,
	.room-shell,
	.table-shell {
		min-height: 100vh;
		padding: 18px;
	}

	.room-shell {
		position: relative;
		overflow: hidden;
	}

	.auth-shell {
		display: grid;
		position: relative;
		overflow: hidden;
		place-items: center;
	}

	.auth-motion {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.float-card,
	.float-chip {
		position: absolute;
		display: grid;
		place-items: center;
		opacity: 0.62;
		filter: drop-shadow(0 18px 22px rgba(0, 0, 0, 0.22));
		will-change: transform;
	}

	.float-card {
		width: 62px;
		aspect-ratio: 0.7;
		border: 1px solid rgba(248, 242, 228, 0.5);
		border-radius: 8px;
		background:
			linear-gradient(145deg, rgba(255, 255, 255, 0.94), rgba(224, 217, 199, 0.82)), #f8f2e4;
		color: #191812;
		font-size: 1.28rem;
		font-weight: 950;
		animation: auth-float-card 9s ease-in-out infinite alternate;
	}

	.float-card i {
		font-style: normal;
	}

	.float-card-b {
		right: 13vw;
		bottom: 16vh;
		color: #cf2836;
		animation-delay: -3.2s;
	}

	.float-card-a {
		left: 12vw;
		top: 18vh;
		transform: rotate(-14deg);
	}

	.float-chip {
		width: 46px;
		aspect-ratio: 1;
		border: 1px solid rgba(229, 201, 118, 0.45);
		border-radius: 999px;
		background: radial-gradient(circle at 34% 28%, #f6dc86, #bd833a 62%, #7d4a1e);
		color: #18150f;
		font-size: 1rem;
		font-weight: 950;
		animation: auth-float-chip 7.8s ease-in-out infinite alternate;
	}

	.float-chip-a {
		right: 21vw;
		top: 22vh;
		color: #a81f2b;
	}

	.float-chip-b {
		left: 22vw;
		bottom: 18vh;
		animation-delay: -2.4s;
	}

	.auth-panel,
	.room-action-panel,
	.hand-panel,
	.match-drawer,
	.friend-panel {
		border: 1px solid rgba(248, 242, 228, 0.14);
		border-radius: 12px;
		background:
			linear-gradient(145deg, rgba(20, 20, 15, 0.84), rgba(12, 16, 12, 0.58)), rgba(14, 13, 9, 0.44);
		box-shadow: 0 18px 36px rgba(0, 0, 0, 0.16);
	}

	.auth-panel {
		display: grid;
		position: relative;
		z-index: 1;
		width: min(430px, 100%);
		gap: 18px;
		overflow: hidden;
		padding: 18px;
		backdrop-filter: blur(18px);
	}

	.auth-panel::before {
		content: '';
		position: absolute;
		inset: -40% -20% auto;
		height: 220px;
		background: radial-gradient(circle, rgba(229, 201, 118, 0.18), transparent 62%);
		pointer-events: none;
	}

	.auth-panel > * {
		position: relative;
		z-index: 1;
	}

	.auth-busy .auth-form {
		opacity: 0.72;
	}

	.auth-choice {
		display: grid;
		gap: 16px;
		animation: panel-pop 180ms ease-out;
	}

	.auth-choice p {
		color: rgba(248, 242, 228, 0.76);
		font-size: 0.96rem;
		font-weight: 720;
		line-height: 1.45;
	}

	.choice-deck {
		position: relative;
		display: flex;
		height: 86px;
		align-items: center;
		justify-content: center;
	}

	.choice-deck span {
		display: grid;
		width: 56px;
		aspect-ratio: 0.72;
		margin-left: -12px;
		place-items: center;
		border: 1px solid rgba(248, 242, 228, 0.52);
		border-radius: 8px;
		background:
			linear-gradient(145deg, rgba(255, 255, 255, 0.94), rgba(226, 219, 200, 0.82)), #f8f2e4;
		color: #171611;
		font-size: 1.05rem;
		font-weight: 950;
		box-shadow: 0 18px 28px rgba(0, 0, 0, 0.2);
		animation: auth-card-fan 2.8s ease-in-out infinite alternate;
	}

	.choice-deck span:nth-child(1) {
		transform: rotate(-10deg);
	}

	.choice-deck span:nth-child(2) {
		color: #c42433;
		animation-delay: -0.8s;
	}

	.choice-deck span:nth-child(3) {
		color: #c42433;
		transform: rotate(10deg);
		animation-delay: -1.4s;
	}

	.auth-choice-actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	.auth-choice-actions button {
		min-height: 54px;
	}

	.auth-form {
		animation: form-slide-in 180ms ease-out;
	}

	.app-header,
	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		width: min(1180px, 100%);
		margin: 0 auto 16px;
	}

	.table-topbar {
		width: min(1440px, 100%);
	}

	.brand-lockup,
	.profile-chip,
	.header-actions {
		display: flex;
		align-items: center;
		gap: 12px;
		min-width: 0;
	}

	.header-actions {
		justify-content: end;
	}

	.brand-logo {
		width: 50px;
		aspect-ratio: 1;
		flex: 0 0 auto;
		border: 1px solid rgba(229, 201, 118, 0.28);
		border-radius: 12px;
		object-fit: cover;
		box-shadow:
			0 10px 20px rgba(0, 0, 0, 0.24),
			0 0 0 3px rgba(229, 201, 118, 0.08);
	}

	.table-brand .brand-logo {
		width: 44px;
	}

	.profile-chip {
		border: 1px solid rgba(248, 242, 228, 0.14);
		border-radius: 999px;
		padding: 6px;
		background: rgba(14, 13, 9, 0.42);
		color: #f8f2e4;
	}

	.profile-menu {
		position: relative;
	}

	.profile-chip i {
		display: grid;
		width: 18px;
		gap: 4px;
	}

	.profile-chip i::before,
	.profile-chip i::after {
		display: block;
		height: 2px;
		border-radius: 999px;
		background: rgba(248, 242, 228, 0.84);
		content: '';
	}

	.profile-dropdown {
		position: absolute;
		z-index: 30;
		top: calc(100% + 8px);
		right: 0;
		display: grid;
		width: 180px;
		gap: 6px;
		border: 1px solid rgba(248, 242, 228, 0.16);
		border-radius: 10px;
		padding: 8px;
		background:
			linear-gradient(145deg, rgba(20, 20, 15, 0.96), rgba(12, 16, 12, 0.9)), rgba(14, 13, 9, 0.94);
		box-shadow: 0 18px 32px rgba(0, 0, 0, 0.28);
		animation: panel-pop 160ms ease-out;
	}

	.profile-dropdown button {
		justify-content: start;
		width: 100%;
		background: rgba(248, 242, 228, 0.08);
		color: #f8f2e4;
		text-align: left;
	}

	.social-tabs {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.profile-summary {
		display: grid;
		grid-template-columns: 44px minmax(0, 1fr);
		align-items: center;
		gap: 12px;
		border: 1px solid rgba(248, 242, 228, 0.12);
		border-radius: 10px;
		padding: 10px;
		background: rgba(248, 242, 228, 0.055);
	}

	.profile-summary > span {
		display: grid;
		width: 44px;
		aspect-ratio: 1;
		place-items: center;
		border-radius: 999px;
		background: linear-gradient(145deg, #e5c05f, #bd893c);
		color: #171611;
		font-weight: 950;
	}

	.profile-summary div {
		min-width: 0;
	}

	.profile-summary strong,
	.profile-summary small {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.profile-summary small,
	.online-dot {
		color: rgba(248, 242, 228, 0.68);
		font-size: 0.76rem;
		font-weight: 850;
	}

	.friend-trigger {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		border: 1px solid rgba(229, 201, 118, 0.2);
		border-radius: 999px;
		background: linear-gradient(135deg, rgba(229, 201, 118, 0.18), rgba(248, 242, 228, 0.08));
		color: #f8f2e4;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.08),
			0 14px 28px rgba(0, 0, 0, 0.12);
	}

	.friend-trigger span {
		position: relative;
		display: inline-grid;
		width: 32px;
		aspect-ratio: 1;
		place-items: center;
		border-radius: 999px;
		background: #e5c05f;
		color: #171611;
		overflow: hidden;
	}

	.friend-trigger i {
		position: absolute;
		--suit-x: -6px;
		--suit-y: -5px;
		font-style: normal;
		font-size: 0.9rem;
		animation: suit-rise 1.8s ease-in-out infinite alternate;
	}

	.friend-trigger i:last-child {
		--suit-x: 6px;
		--suit-y: 5px;
		color: #c42433;
		animation-delay: -0.6s;
	}

	.talk-trigger {
		position: relative;
		overflow: hidden;
		background: linear-gradient(135deg, rgba(80, 152, 111, 0.28), rgba(229, 201, 118, 0.12));
	}

	.talk-trigger::after {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			120deg,
			transparent 20%,
			rgba(255, 255, 255, 0.16),
			transparent 80%
		);
		content: '';
		pointer-events: none;
		transform: translateX(-120%);
		animation: talk-trigger-sheen 2.8s ease-in-out infinite;
	}

	.talk-trigger > * {
		position: relative;
		z-index: 1;
	}

	.talk-trigger span {
		background: linear-gradient(145deg, #e5c05f, #5b9b70);
	}

	.talk-trigger i {
		font-size: 0.68rem;
	}

	.friend-trigger b {
		display: grid;
		min-width: 22px;
		height: 22px;
		place-items: center;
		border-radius: 999px;
		background: #ff6961;
		color: #171611;
		font-size: 0.74rem;
		font-weight: 950;
		box-shadow: 0 0 0 3px rgba(255, 105, 97, 0.12);
	}

	.friend-list-trigger span {
		font-size: 0;
	}

	.friend-list-trigger span::before {
		content: 'FR';
		font-size: 0.72rem;
		font-weight: 950;
	}

	.friend-list-trigger i {
		display: none;
	}

	.profile-chip span,
	.player-list span,
	.friend-results > article > span {
		display: grid;
		width: 44px;
		aspect-ratio: 1;
		place-items: center;
		border-radius: 8px;
		background: linear-gradient(145deg, #e5c05f, #bd893c);
		color: #171611;
		font-weight: 950;
	}

	.profile-chip span,
	.player-list span,
	.friend-results > article > span {
		width: 36px;
		border-radius: 999px;
		font-size: 0.72rem;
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

	label {
		display: grid;
		gap: 8px;
	}

	label span,
	.control-label {
		font-weight: 950;
	}

	input {
		width: 100%;
		min-height: 46px;
		border: 1px solid rgba(248, 242, 228, 0.2);
		border-radius: 8px;
		padding: 0 12px;
		background: rgba(20, 18, 12, 0.52);
		color: #f8f2e4;
		font-weight: 850;
	}

	.code-input {
		text-transform: uppercase;
	}

	.auth-tabs,
	.segmented {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.auth-form,
	.setup-block,
	.room-action-panel {
		display: grid;
		gap: 12px;
	}

	.home-grid,
	.room-dashboard {
		display: grid;
		width: min(1180px, 100%);
		margin-inline: auto;
		gap: 16px;
	}

	.home-grid {
		grid-template-columns: minmax(0, 1fr) minmax(280px, 0.9fr);
	}

	.room-dashboard {
		grid-template-columns: minmax(0, 1fr) minmax(280px, 0.82fr);
	}

	.room-ambient {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.room-ambient span {
		position: absolute;
		display: block;
		width: 72px;
		aspect-ratio: 0.72;
		border: 1px solid rgba(248, 242, 228, 0.24);
		border-radius: 9px;
		background:
			linear-gradient(145deg, rgba(248, 242, 228, 0.18), rgba(248, 242, 228, 0.04)),
			rgba(248, 242, 228, 0.06);
		filter: blur(0.2px);
		opacity: 0.4;
		animation: lobby-drift 8s ease-in-out infinite alternate;
	}

	.room-ambient span:nth-child(1) {
		left: 8vw;
		top: 18vh;
		transform: rotate(-12deg);
	}

	.room-ambient span:nth-child(2) {
		right: 10vw;
		top: 24vh;
		animation-delay: -2.2s;
	}

	.room-ambient span:nth-child(3) {
		right: 24vw;
		bottom: 14vh;
		transform: rotate(14deg);
		animation-delay: -4.6s;
	}

	.room-hero {
		display: grid;
		position: relative;
		grid-column: 1 / -1;
		grid-template-columns: minmax(0, 0.7fr) minmax(280px, 1.3fr) 150px;
		gap: 14px;
		overflow: hidden;
		border: 1px solid rgba(248, 242, 228, 0.14);
		border-radius: 12px;
		padding: 16px;
		background: linear-gradient(135deg, rgba(32, 90, 59, 0.72), rgba(36, 26, 31, 0.62));
	}

	.room-hero strong {
		font-size: 2.5rem;
		line-height: 1;
	}

	.room-hero small {
		display: block;
		margin-top: 7px;
		color: rgba(248, 242, 228, 0.72);
		font-size: 0.82rem;
		font-weight: 760;
	}

	.lobby-motion {
		display: flex;
		min-height: 82px;
		align-items: center;
		justify-content: center;
	}

	.lobby-motion span {
		width: 46px;
		aspect-ratio: 0.72;
		margin-left: -15px;
		border: 1px solid rgba(248, 242, 228, 0.42);
		border-radius: 7px;
		background:
			linear-gradient(145deg, rgba(248, 242, 228, 0.88), rgba(210, 202, 181, 0.72)), #f8f2e4;
		box-shadow: 0 14px 24px rgba(0, 0, 0, 0.18);
		animation: lobby-card-pulse 1.8s ease-in-out infinite alternate;
	}

	.lobby-motion span:nth-child(2) {
		animation-delay: -0.45s;
	}

	.lobby-motion span:nth-child(3) {
		animation-delay: -0.9s;
	}

	.room-stats {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 8px;
	}

	.lobby-status {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: minmax(0, 0.38fr) minmax(0, 0.62fr);
		gap: 12px;
		align-items: center;
		border: 1px solid rgba(229, 201, 118, 0.16);
		border-radius: 12px;
		padding: 14px 16px;
		background: rgba(14, 13, 9, 0.42);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
	}

	.lobby-status p:last-child {
		color: rgba(248, 242, 228, 0.76);
		font-size: 0.92rem;
		font-weight: 760;
		line-height: 1.4;
	}

	.lobby-status strong {
		color: #e5c976;
	}

	.room-stats span,
	.room-card {
		border: 1px solid rgba(248, 242, 228, 0.12);
		border-radius: 8px;
		background: rgba(14, 13, 9, 0.38);
	}

	.room-stats span {
		display: grid;
		min-height: 64px;
		place-items: center;
		padding: 8px;
		text-align: center;
		font-weight: 900;
	}

	.room-action-panel {
		align-content: start;
		padding: 16px;
	}

	.room-card {
		display: grid;
		justify-items: start;
		gap: 3px;
		min-height: 78px;
		padding: 12px;
		color: #f8f2e4;
		text-align: left;
	}

	.room-card span {
		color: #e5c976;
		font-weight: 950;
	}

	.friend-layer {
		position: fixed;
		z-index: 40;
		inset: 0;
		display: grid;
		align-items: start;
		justify-items: end;
		padding: 82px max(18px, calc((100vw - 1180px) / 2)) 18px;
		background: rgba(7, 8, 6, 0.36);
		backdrop-filter: blur(10px);
		animation: panel-fade 140ms ease-out;
	}

	.friend-layer-dismiss {
		position: absolute;
		inset: 0;
		min-height: 0;
		border-radius: 0;
		background: transparent;
	}

	.friend-panel {
		position: relative;
		display: grid;
		width: min(440px, calc(100vw - 36px));
		gap: 14px;
		padding: 16px;
		transform-origin: top right;
		animation: panel-pop 180ms ease-out;
	}

	.talk-layer {
		justify-items: center;
		padding-top: 68px;
	}

	.talk-panel {
		position: relative;
		z-index: 1;
		display: grid;
		width: min(980px, calc(100vw - 36px));
		max-height: min(760px, calc(100vh - 96px));
		overflow: hidden;
		border: 1px solid rgba(248, 242, 228, 0.16);
		border-radius: 14px;
		background:
			linear-gradient(145deg, rgba(16, 20, 15, 0.94), rgba(18, 14, 16, 0.92)), rgba(14, 13, 9, 0.92);
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.34);
		animation: talk-panel-in 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}

	.talk-panel::before {
		position: absolute;
		inset: -80px auto auto -80px;
		width: 240px;
		aspect-ratio: 1;
		border-radius: 999px;
		background: radial-gradient(circle, rgba(229, 201, 118, 0.18), transparent 64%);
		content: '';
		pointer-events: none;
	}

	.talk-head {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		border-bottom: 1px solid rgba(248, 242, 228, 0.1);
		padding: 16px;
	}

	.talk-body {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: 300px minmax(0, 1fr);
		min-height: 540px;
	}

	.talk-sidebar {
		position: relative;
		display: grid;
		align-content: start;
		gap: 12px;
		overflow: hidden;
		border-right: 1px solid rgba(248, 242, 228, 0.1);
		padding: 14px;
		background: rgba(248, 242, 228, 0.035);
	}

	.talk-orbit {
		position: absolute;
		inset: auto 20px 18px auto;
		width: 92px;
		height: 76px;
		opacity: 0.18;
		pointer-events: none;
	}

	.talk-orbit span,
	.chat-cards span {
		position: absolute;
		width: 34px;
		aspect-ratio: 0.72;
		border: 1px solid rgba(248, 242, 228, 0.42);
		border-radius: 6px;
		background:
			linear-gradient(145deg, rgba(248, 242, 228, 0.88), rgba(215, 205, 183, 0.76)), #f8f2e4;
		box-shadow: 0 10px 20px rgba(0, 0, 0, 0.18);
		animation: chat-card-drift 2.6s ease-in-out infinite alternate;
	}

	.talk-orbit span:nth-child(1),
	.chat-cards span:nth-child(1) {
		left: 0;
		top: 12px;
		transform: rotate(-12deg);
	}

	.talk-orbit span:nth-child(2),
	.chat-cards span:nth-child(2) {
		left: 28px;
		top: 2px;
		animation-delay: -0.7s;
	}

	.talk-orbit span:nth-child(3),
	.chat-cards span:nth-child(3) {
		left: 56px;
		top: 14px;
		transform: rotate(12deg);
		animation-delay: -1.4s;
	}

	.talk-thread-list,
	.talk-messages {
		display: grid;
		gap: 8px;
		overflow-y: auto;
		scroll-behavior: smooth;
		scrollbar-width: thin;
	}

	.talk-thread-list.syncing {
		animation: soft-sync 1.2s ease-in-out infinite alternate;
	}

	.talk-thread-list {
		max-height: 480px;
	}

	.talk-thread-list button {
		display: grid;
		grid-template-columns: 38px minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		min-height: 64px;
		border: 1px solid rgba(248, 242, 228, 0.1);
		border-radius: 10px;
		background: rgba(14, 13, 9, 0.46);
		color: #f8f2e4;
		text-align: left;
	}

	.talk-thread-list button.active,
	.talk-thread-list button:hover {
		border-color: rgba(229, 201, 118, 0.4);
		background: linear-gradient(135deg, rgba(229, 201, 118, 0.16), rgba(248, 242, 228, 0.06));
	}

	.talk-thread-skeleton {
		display: grid;
		gap: 8px;
	}

	.talk-thread-skeleton article {
		display: grid;
		grid-template-columns: 38px minmax(0, 1fr);
		align-items: center;
		gap: 10px;
		min-height: 64px;
		border: 1px solid rgba(248, 242, 228, 0.08);
		border-radius: 10px;
		padding: 9px 10px;
		background: rgba(14, 13, 9, 0.34);
	}

	.talk-thread-skeleton div,
	.talk-message-skeleton article {
		display: grid;
		gap: 8px;
	}

	.talk-thread-list span {
		display: grid;
		width: 38px;
		aspect-ratio: 1;
		place-items: center;
		border-radius: 999px;
		background: linear-gradient(145deg, #e5c05f, #bd893c);
		color: #171611;
		font-size: 0.74rem;
		font-weight: 950;
	}

	.talk-thread-list div,
	.talk-thread-list strong,
	.talk-thread-list small {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.talk-thread-list small,
	.talk-thread-list time {
		color: rgba(248, 242, 228, 0.62);
		font-size: 0.72rem;
		font-weight: 760;
	}

	.talk-chat {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto auto;
		min-width: 0;
		min-height: 0;
		padding: 14px;
		background:
			linear-gradient(90deg, rgba(255, 255, 255, 0.025) 1px, transparent 1px),
			linear-gradient(0deg, rgba(255, 255, 255, 0.02) 1px, transparent 1px);
		background-size: 28px 28px;
	}

	.talk-messages {
		align-content: end;
		min-height: 0;
		max-height: 430px;
		padding: 4px 3px 12px;
	}

	.talk-message-skeleton {
		display: grid;
		align-content: end;
		gap: 10px;
		min-height: 240px;
	}

	.talk-message-skeleton article {
		width: min(72%, 420px);
		border: 1px solid rgba(248, 242, 228, 0.08);
		border-radius: 12px;
		padding: 11px;
		background: rgba(14, 13, 9, 0.42);
	}

	.talk-message-skeleton article.mine {
		justify-self: end;
		background: linear-gradient(135deg, rgba(229, 201, 118, 0.11), rgba(18, 18, 13, 0.58));
	}

	.talk-message {
		display: flex;
		justify-content: flex-start;
	}

	.talk-message.mine {
		justify-content: flex-end;
	}

	.talk-bubble {
		display: grid;
		width: min(78%, 520px);
		gap: 7px;
		border: 1px solid rgba(248, 242, 228, 0.12);
		border-radius: 12px;
		padding: 10px;
		background: rgba(14, 13, 9, 0.56);
		box-shadow: 0 12px 24px rgba(0, 0, 0, 0.16);
		animation: message-in 190ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}

	.talk-message.mine .talk-bubble {
		border-color: rgba(229, 201, 118, 0.22);
		background: linear-gradient(135deg, rgba(229, 201, 118, 0.18), rgba(18, 18, 13, 0.72));
	}

	.talk-meta,
	.talk-message-actions,
	.reaction-row,
	.reply-preview,
	.composer-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.talk-meta {
		justify-content: space-between;
		color: rgba(248, 242, 228, 0.68);
		font-size: 0.76rem;
	}

	.talk-bubble p {
		overflow-wrap: anywhere;
		color: #f8f2e4;
		font-size: 0.92rem;
		font-weight: 720;
		line-height: 1.42;
	}

	.reply-chip,
	.reply-preview {
		border: 1px solid rgba(229, 201, 118, 0.18);
		border-radius: 9px;
		background: rgba(248, 242, 228, 0.06);
		color: #f8f2e4;
	}

	.reply-chip {
		display: grid;
		min-height: 0;
		justify-items: start;
		padding: 8px;
		text-align: left;
	}

	.reply-chip span,
	.reply-preview span {
		color: #e5c976;
		font-size: 0.72rem;
		font-weight: 950;
	}

	.reply-chip small,
	.reply-preview small {
		display: block;
		overflow: hidden;
		color: rgba(248, 242, 228, 0.72);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.talk-message-actions {
		flex-wrap: wrap;
		justify-content: space-between;
	}

	.talk-message-actions > button,
	.reaction-row button {
		min-height: 30px;
		border-radius: 999px;
		background: rgba(248, 242, 228, 0.08);
		color: rgba(248, 242, 228, 0.76);
		font-size: 0.72rem;
	}

	.reaction-row {
		flex-wrap: wrap;
	}

	.reaction-row button {
		display: inline-flex;
		min-width: 36px;
		align-items: center;
		justify-content: center;
		gap: 4px;
		padding-inline: 9px;
		transform: translateZ(0);
		transition:
			transform 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.reaction-row button span {
		display: inline-grid;
		place-items: center;
		font-size: 1rem;
		line-height: 1;
		filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.22));
	}

	.reaction-row button:hover:not(:disabled) {
		transform: translateY(-2px) scale(1.04);
	}

	.reaction-row button.active {
		background: #e5c05f;
		color: #171611;
		box-shadow: 0 0 0 3px rgba(229, 201, 118, 0.12);
	}

	.reaction-row b {
		min-width: 14px;
		font-size: 0.68rem;
	}

	.talk-thread-skeleton span,
	.talk-thread-skeleton i,
	.talk-thread-skeleton b,
	.talk-message-skeleton span,
	.talk-message-skeleton i,
	.talk-message-skeleton b {
		display: block;
		position: relative;
		overflow: hidden;
		border-radius: 999px;
		background: rgba(248, 242, 228, 0.1);
	}

	.talk-thread-skeleton span {
		width: 38px;
		aspect-ratio: 1;
		background:
			linear-gradient(110deg, transparent 0 34%, rgba(255, 255, 255, 0.35) 46%, transparent 58%),
			linear-gradient(145deg, rgba(229, 192, 95, 0.95), rgba(93, 150, 104, 0.78));
		background-size:
			220% 100%,
			auto;
		animation: skeleton-sweep 1.3s linear infinite;
	}

	.talk-thread-skeleton i,
	.talk-message-skeleton span {
		width: 62%;
		height: 10px;
	}

	.talk-thread-skeleton b,
	.talk-message-skeleton i,
	.talk-message-skeleton b {
		width: 42%;
		height: 9px;
	}

	.talk-message-skeleton b {
		width: 24%;
	}

	.talk-thread-skeleton i::after,
	.talk-thread-skeleton b::after,
	.talk-message-skeleton span::after,
	.talk-message-skeleton i::after,
	.talk-message-skeleton b::after {
		position: absolute;
		inset: 0;
		background: linear-gradient(90deg, transparent, rgba(229, 201, 118, 0.22), transparent);
		content: '';
		transform: translateX(-100%);
		animation: shimmer 1.2s linear infinite;
	}

	.talk-composer {
		display: grid;
		gap: 8px;
		border-top: 1px solid rgba(248, 242, 228, 0.1);
		padding-top: 10px;
	}

	.reply-preview {
		justify-content: space-between;
		padding: 8px 9px;
	}

	.reply-preview div {
		min-width: 0;
	}

	.reply-preview button {
		min-height: 30px;
		background: rgba(248, 242, 228, 0.1);
		color: #f8f2e4;
	}

	.composer-row {
		align-items: stretch;
	}

	.composer-row input {
		min-width: 0;
	}

	.composer-row button {
		min-width: 92px;
	}

	.talk-empty {
		display: grid;
		place-items: center;
		gap: 14px;
		min-height: 240px;
		border: 1px dashed rgba(248, 242, 228, 0.16);
		border-radius: 12px;
		background: rgba(248, 242, 228, 0.04);
		color: rgba(248, 242, 228, 0.72);
		font-weight: 820;
		text-align: center;
	}

	.talk-empty.fill {
		min-height: 100%;
	}

	.chat-cards {
		position: relative;
		width: 96px;
		height: 72px;
	}

	.share-note {
		color: #e5c976;
	}

	.friend-panel::before {
		content: '♠';
		position: absolute;
		right: 20px;
		bottom: 20px;
		color: rgba(248, 242, 228, 0.045);
		font-size: 8rem;
		font-weight: 950;
		line-height: 1;
		pointer-events: none;
	}

	.friend-panel > * {
		position: relative;
		z-index: 1;
	}

	.friend-panel header,
	.friend-finder {
		display: grid;
		gap: 12px;
	}

	.friend-panel header {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
	}

	.friend-finder {
		grid-template-columns: minmax(0, 1fr) 112px;
		align-items: end;
	}

	.friend-results,
	.friend-skeleton {
		display: grid;
		gap: 8px;
	}

	.request-tray {
		display: grid;
		gap: 9px;
		border: 1px solid rgba(229, 201, 118, 0.14);
		border-radius: 10px;
		padding: 10px;
		background: rgba(248, 242, 228, 0.04);
	}

	.request-tray-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.request-tray-head small,
	.request-empty {
		color: rgba(248, 242, 228, 0.66);
		font-size: 0.78rem;
		font-weight: 760;
	}

	.friend-results article,
	.friend-skeleton article {
		display: grid;
		grid-template-columns: 36px minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		min-height: 62px;
		border: 1px solid rgba(248, 242, 228, 0.12);
		border-radius: 9px;
		padding: 10px;
		background: rgba(14, 13, 9, 0.46);
	}

	.compact-results article {
		grid-template-columns: 36px minmax(0, 1fr) auto auto;
	}

	.friend-results div,
	.friend-skeleton div {
		display: grid;
		min-width: 0;
		gap: 5px;
	}

	.friend-results strong,
	.friend-results small {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.friend-results small {
		color: rgba(248, 242, 228, 0.7);
		font-size: 0.78rem;
	}

	.friend-skeleton > article > span {
		width: 36px;
		aspect-ratio: 1;
		border-radius: 999px;
	}

	.friend-skeleton i {
		display: block;
		width: 76%;
		height: 10px;
	}

	.friend-skeleton i:last-child {
		width: 46%;
	}

	.friend-skeleton b {
		width: 52px;
		height: 28px;
	}

	.friend-empty {
		display: grid;
		justify-items: center;
		gap: 12px;
		border: 1px dashed rgba(248, 242, 228, 0.16);
		border-radius: 10px;
		padding: 18px 14px;
		background: rgba(248, 242, 228, 0.045);
		text-align: center;
	}

	.friend-empty p {
		color: rgba(248, 242, 228, 0.72);
		font-size: 0.86rem;
		font-weight: 760;
	}

	.mini-hand {
		display: flex;
		height: 42px;
		align-items: center;
	}

	.mini-hand span {
		display: grid;
		width: 30px;
		aspect-ratio: 0.72;
		margin-left: -5px;
		place-items: center;
		border: 1px solid rgba(248, 242, 228, 0.44);
		border-radius: 5px;
		background: rgba(248, 242, 228, 0.9);
		color: #171611;
		font-size: 0.8rem;
		font-weight: 950;
		box-shadow: 0 8px 18px rgba(0, 0, 0, 0.16);
		animation: mini-card-bob 2.1s ease-in-out infinite alternate;
	}

	.mini-hand span:nth-child(2) {
		color: #c42433;
		animation-delay: -0.7s;
	}

	.mini-hand span:nth-child(3) {
		color: #c42433;
		animation-delay: -1.2s;
	}

	.friend-notice {
		border: 1px solid rgba(248, 242, 228, 0.12);
		border-radius: 999px;
		padding: 8px 10px;
		background: rgba(248, 242, 228, 0.08);
		color: rgba(248, 242, 228, 0.78);
		font-size: 0.78rem;
		font-weight: 850;
	}

	.player-list,
	.standings,
	.log-panel,
	.room-info-panel {
		display: grid;
		gap: 8px;
	}

	.player-list article,
	.standings article {
		display: grid;
		grid-template-columns: 36px 1fr auto;
		align-items: center;
		gap: 10px;
		border: 1px solid rgba(248, 242, 228, 0.12);
		border-radius: 8px;
		padding: 10px;
		background: rgba(14, 13, 9, 0.46);
	}

	.player-list article.waiting-seat {
		border-style: dashed;
		background:
			linear-gradient(90deg, transparent, rgba(229, 201, 118, 0.08), transparent),
			rgba(14, 13, 9, 0.32);
		background-size:
			220% 100%,
			auto;
		animation: waiting-seat-sheen 2.3s linear infinite;
	}

	.player-list div,
	.standings div {
		min-width: 0;
	}

	.player-list strong,
	.player-list small,
	.standings strong,
	.standings small {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.player-list small,
	.standings small,
	.combo-readout span,
	.seat small,
	.seat span {
		color: rgba(248, 242, 228, 0.7);
		font-size: 0.78rem;
	}

	.tiny-action {
		min-height: 34px;
		padding-inline: 10px;
		font-size: 0.78rem;
	}

	.room-code-card {
		display: grid;
		gap: 4px;
		border: 1px solid rgba(229, 201, 118, 0.22);
		border-radius: 10px;
		padding: 12px;
		background: linear-gradient(135deg, rgba(32, 90, 59, 0.58), rgba(36, 26, 31, 0.42));
	}

	.room-code-card span,
	.drawer-stats span {
		color: rgba(248, 242, 228, 0.7);
		font-size: 0.76rem;
		font-weight: 850;
	}

	.room-code-card strong {
		color: #f5df9f;
		font-size: 2rem;
		line-height: 1;
	}

	.drawer-stats {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.drawer-stats article {
		display: grid;
		gap: 3px;
		border: 1px solid rgba(248, 242, 228, 0.12);
		border-radius: 8px;
		padding: 10px;
		background: rgba(14, 13, 9, 0.38);
	}

	.drawer-stats strong {
		font-size: 1rem;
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

	button {
		min-height: 42px;
		border: 0;
		border-radius: 8px;
		padding: 0 14px;
		font-weight: 950;
		touch-action: manipulation;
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
	.chosen {
		background: #e5c05f;
		color: #171611;
	}

	.secondary,
	.auth-tabs button,
	.segmented button {
		background: rgba(248, 242, 228, 0.12);
		color: #f8f2e4;
	}

	.segmented button {
		position: relative;
		overflow: hidden;
		border: 1px solid rgba(248, 242, 228, 0.06);
		transition:
			transform 130ms ease,
			border-color 130ms ease,
			background 130ms ease,
			box-shadow 130ms ease,
			color 130ms ease;
	}

	.segmented button::after {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle at center, rgba(229, 201, 118, 0.28), transparent 58%);
		content: '';
		opacity: 0;
		pointer-events: none;
		transform: scale(0.78);
		transition:
			opacity 160ms ease,
			transform 160ms ease;
	}

	.segmented button:active:not(:disabled) {
		transform: translateY(1px) scale(0.985);
	}

	.segmented button:active:not(:disabled)::after {
		opacity: 1;
		transform: scale(1);
	}

	.segmented button.chosen,
	.auth-tabs button.chosen {
		border-color: rgba(229, 201, 118, 0.66);
		background:
			linear-gradient(135deg, rgba(229, 201, 118, 0.96), rgba(191, 136, 56, 0.92)), #e5c05f;
		color: #171611;
		box-shadow:
			0 0 0 2px rgba(229, 201, 118, 0.1),
			0 12px 24px rgba(0, 0, 0, 0.16),
			inset 0 1px 0 rgba(255, 255, 255, 0.2);
		transform: translateY(-1px);
	}

	.start-button {
		width: 100%;
		min-height: 48px;
	}

	.create-room-button {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		border: 1px solid rgba(255, 232, 154, 0.36);
		background:
			linear-gradient(110deg, #e5c05f 0%, #f7d97a 38%, #c8923f 72%, #e5c05f 100%), #e5c05f;
		background-size: 220% 100%;
		box-shadow:
			0 14px 28px rgba(0, 0, 0, 0.18),
			0 0 0 2px rgba(229, 201, 118, 0.1);
		animation: create-button-glow 3.8s ease-in-out infinite;
	}

	.create-room-button::before,
	.create-room-button::after {
		position: absolute;
		inset: 0;
		content: '';
		pointer-events: none;
	}

	.create-room-button::before {
		z-index: 0;
		background:
			radial-gradient(circle at 18% 50%, rgba(24, 21, 15, 0.22) 0 8px, transparent 9px),
			radial-gradient(circle at 42% 50%, rgba(196, 36, 51, 0.2) 0 7px, transparent 8px),
			radial-gradient(circle at 68% 50%, rgba(24, 21, 15, 0.18) 0 8px, transparent 9px);
		opacity: 0.42;
		transform: translateX(-18%);
		animation: create-suit-flow 5.2s linear infinite;
	}

	.create-room-button::after {
		z-index: 2;
		background: linear-gradient(
			115deg,
			transparent 18%,
			rgba(255, 255, 255, 0.42),
			transparent 42%
		);
		transform: translateX(-120%);
		animation: create-button-sheen 2.6s ease-in-out infinite;
	}

	.create-room-button > span {
		position: relative;
		z-index: 1;
	}

	.create-room-button:active:not(:disabled) {
		transform: translateY(1px) scale(0.992);
	}

	.form-error {
		color: #ffb0a5;
		font-weight: 800;
	}

	.auth-note {
		border: 1px solid rgba(248, 242, 228, 0.12);
		border-radius: 8px;
		padding: 10px 12px;
		background: rgba(248, 242, 228, 0.08);
		color: rgba(248, 242, 228, 0.78);
		font-size: 0.86rem;
		font-weight: 760;
		line-height: 1.35;
	}

	.auth-loader {
		display: grid;
		gap: 12px;
		border: 1px solid rgba(229, 201, 118, 0.18);
		border-radius: 10px;
		padding: 12px;
		background: rgba(8, 10, 8, 0.48);
	}

	.skeleton-cards {
		display: flex;
		justify-content: center;
		min-height: 58px;
	}

	.skeleton-cards span {
		width: 40px;
		aspect-ratio: 0.7;
		margin-left: -8px;
		border: 1px solid rgba(248, 242, 228, 0.38);
		border-radius: 7px;
		background:
			linear-gradient(110deg, transparent 0 34%, rgba(255, 255, 255, 0.45) 46%, transparent 58%),
			linear-gradient(145deg, rgba(248, 242, 228, 0.86), rgba(205, 197, 177, 0.72));
		background-size:
			220% 100%,
			auto;
		box-shadow: 0 9px 18px rgba(0, 0, 0, 0.16);
		transform: rotate(calc((var(--card-index, 0) - 1) * 8deg));
		animation: skeleton-sweep 1.3s linear infinite;
	}

	.skeleton-cards span:nth-child(1) {
		--card-index: 0;
	}

	.skeleton-cards span:nth-child(2) {
		--card-index: 1;
	}

	.skeleton-cards span:nth-child(3) {
		--card-index: 2;
	}

	.skeleton-copy {
		display: grid;
		gap: 8px;
	}

	.skeleton-copy span,
	.friend-skeleton i,
	.friend-skeleton b,
	.friend-skeleton > article > span {
		position: relative;
		overflow: hidden;
		border-radius: 999px;
		background: rgba(248, 242, 228, 0.1);
	}

	.skeleton-copy span::after,
	.friend-skeleton i::after,
	.friend-skeleton b::after,
	.friend-skeleton > article > span::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(90deg, transparent, rgba(229, 201, 118, 0.22), transparent);
		transform: translateX(-100%);
		animation: shimmer 1.2s linear infinite;
	}

	.skeleton-copy span {
		height: 10px;
	}

	.skeleton-copy span:last-child {
		width: 68%;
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
		--hand-card-w: 76px;
		--hand-overlap: 0px;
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
		-webkit-overflow-scrolling: touch;
		overscroll-behavior-x: contain;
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
		position: relative;
		z-index: var(--card-order, 0);
		flex: 0 0 auto;
		width: var(--hand-card-w);
		height: calc(var(--hand-card-w) * 1.4);
		border: 0;
		padding: 0;
		background: transparent;
		touch-action: manipulation;
		transform-origin: center bottom;
		transition:
			transform 150ms ease,
			filter 150ms ease;
	}

	.card-button :global(.card-face) {
		--card-w: var(--hand-card-w);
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
		z-index: 100;
	}

	.card-button.selected :global(.card-face) {
		--selected-lift: -12px;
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

	@keyframes auth-float-card {
		0% {
			transform: translate3d(0, 0, 0) rotate(-14deg);
		}
		100% {
			transform: translate3d(16px, -18px, 0) rotate(-7deg);
		}
	}

	@keyframes auth-float-chip {
		0% {
			transform: translate3d(0, 0, 0) scale(1);
		}
		100% {
			transform: translate3d(-12px, 14px, 0) scale(1.04);
		}
	}

	@keyframes auth-card-fan {
		to {
			transform: translateY(-7px) rotate(4deg);
		}
	}

	@keyframes form-slide-in {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}

	@keyframes suit-rise {
		0% {
			transform: translate(var(--suit-x), var(--suit-y)) rotate(-10deg);
		}
		100% {
			transform: translate(calc(var(--suit-x) + 4px), calc(var(--suit-y) - 3px)) rotate(8deg);
		}
	}

	@keyframes lobby-drift {
		to {
			transform: translate3d(14px, -18px, 0) rotate(8deg);
		}
	}

	@keyframes lobby-card-pulse {
		to {
			transform: translateY(-8px) rotate(4deg);
		}
	}

	@keyframes waiting-seat-sheen {
		to {
			background-position:
				-220% 0,
				0 0;
		}
	}

	@keyframes panel-fade {
		from {
			opacity: 0;
		}
	}

	@keyframes panel-pop {
		from {
			opacity: 0;
			transform: translateY(-8px) scale(0.98);
		}
	}

	@keyframes talk-panel-in {
		from {
			opacity: 0;
			transform: translate3d(0, 14px, 0) scale(0.985);
		}

		to {
			opacity: 1;
			transform: translate3d(0, 0, 0) scale(1);
		}
	}

	@keyframes talk-trigger-sheen {
		45%,
		100% {
			transform: translateX(120%);
		}
	}

	@keyframes chat-card-drift {
		to {
			transform: translateY(-7px) rotate(6deg);
		}
	}

	@keyframes message-in {
		from {
			opacity: 0;
			transform: translate3d(0, 10px, 0) scale(0.985);
		}

		to {
			opacity: 1;
			transform: translate3d(0, 0, 0) scale(1);
		}
	}

	@keyframes soft-sync {
		to {
			filter: saturate(1.08);
		}
	}

	@keyframes create-button-glow {
		0%,
		100% {
			background-position: 0% 50%;
			box-shadow:
				0 14px 28px rgba(0, 0, 0, 0.18),
				0 0 0 2px rgba(229, 201, 118, 0.1);
		}

		50% {
			background-position: 100% 50%;
			box-shadow:
				0 16px 30px rgba(0, 0, 0, 0.2),
				0 0 0 3px rgba(229, 201, 118, 0.16);
		}
	}

	@keyframes create-suit-flow {
		to {
			transform: translateX(18%);
		}
	}

	@keyframes create-button-sheen {
		45%,
		100% {
			transform: translateX(120%);
		}
	}

	@keyframes skeleton-sweep {
		to {
			background-position:
				-120% 0,
				0 0;
		}
	}

	@keyframes shimmer {
		to {
			transform: translateX(100%);
		}
	}

	@keyframes mini-card-bob {
		to {
			transform: translateY(-5px) rotate(3deg);
		}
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

	@media (max-width: 760px) {
		.auth-shell,
		.home-shell,
		.room-shell,
		.table-shell {
			padding: 10px;
		}

		.app-header,
		.table-topbar,
		.hand-header,
		.movebar {
			align-items: start;
			grid-template-columns: 1fr;
			flex-direction: column;
		}

		.app-header {
			gap: 12px;
		}

		.profile-chip {
			width: 100%;
			justify-content: space-between;
			border-radius: 8px;
		}

		.header-actions {
			display: grid;
			grid-template-columns: 1fr;
			width: 100%;
		}

		.friend-trigger {
			justify-content: center;
			border-radius: 8px;
		}

		.brand-logo {
			width: 44px;
			border-radius: 10px;
		}

		.table-brand .brand-logo {
			width: 40px;
		}

		h1 {
			font-size: 1.68rem;
		}

		.home-grid,
		.room-dashboard,
		.room-hero,
		.lobby-status {
			grid-template-columns: 1fr;
		}

		.room-stats {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.friend-finder {
			grid-template-columns: 1fr;
		}

		.friend-layer {
			align-items: end;
			justify-items: center;
			padding: 10px;
		}

		.friend-panel {
			width: 100%;
			max-height: min(78vh, 620px);
			overflow-y: auto;
			transform-origin: bottom center;
		}

		.talk-layer {
			align-items: end;
			padding: 10px;
		}

		.talk-panel {
			width: 100%;
			max-height: calc(100vh - 20px);
			border-radius: 12px;
		}

		.talk-head {
			padding: 12px;
		}

		.talk-body {
			grid-template-columns: 1fr;
			min-height: min(78vh, 680px);
		}

		.talk-sidebar {
			border-right: 0;
			border-bottom: 1px solid rgba(248, 242, 228, 0.1);
			padding: 10px;
		}

		.talk-thread-list {
			display: flex;
			max-height: none;
			overflow-x: auto;
			overflow-y: hidden;
			padding-bottom: 4px;
		}

		.talk-thread-list button {
			flex: 0 0 226px;
		}

		.talk-chat {
			min-height: 420px;
			padding: 10px;
		}

		.talk-messages {
			max-height: 330px;
		}

		.talk-bubble {
			width: min(92%, 520px);
		}

		.composer-row {
			display: grid;
			grid-template-columns: 1fr;
		}

		.composer-row button {
			width: 100%;
		}

		.compact-results article {
			grid-template-columns: 36px minmax(0, 1fr);
		}

		.compact-results .tiny-action {
			width: 100%;
		}

		.table-actions {
			display: grid;
			grid-template-columns: repeat(5, minmax(0, 1fr));
			width: 100%;
		}

		.icon-button,
		.round-pill {
			min-width: 0;
			padding: 8px 10px;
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

		.hand-panel {
			--hand-card-w: clamp(41px, 11.8vw, 49px);
			--hand-overlap: clamp(-25px, -7vw, -21px);
			padding: 12px;
		}

		.combo-readout {
			display: flex;
			width: 100%;
			min-width: 0;
			align-items: center;
			justify-content: space-between;
			gap: 10px;
			border-radius: 10px;
			padding: 7px 10px;
		}

		.combo-readout span {
			flex: 0 0 auto;
			font-size: 0.8rem;
		}

		.combo-readout strong {
			min-width: 0;
			overflow: hidden;
			font-size: 0.9rem;
			text-align: right;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.hand-header {
			gap: 10px;
			margin-bottom: 8px;
		}

		.move-actions {
			grid-auto-flow: row;
			grid-template-columns: repeat(3, minmax(0, 1fr));
			width: 100%;
		}

		.hand {
			gap: 6px;
			padding-inline: 4px;
		}

		.hand.compact {
			min-width: max-content;
			justify-content: flex-start;
			gap: 0;
			padding-inline: 6px 14px;
		}

		.hand.compact .card-button + .card-button {
			margin-left: var(--hand-overlap);
		}

		.hand.compact .card-button.selected {
			transform: translateY(-6px) scale(1.035);
		}

		.hand-scroll {
			padding-top: 12px;
			padding-bottom: 10px;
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

	@supports (-webkit-touch-callout: none) {
		@media (max-width: 760px) {
			.hand-panel {
				--hand-card-w: clamp(39px, 11.2vw, 47px);
				--hand-overlap: clamp(-26px, -7.4vw, -22px);
			}

			.hand.compact .card-button.selected {
				transform: translate3d(0, -5px, 0) scale(1.03);
			}

			.card-button.selected :global(.card-face) {
				transform: translate3d(0, 0, 0);
			}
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
