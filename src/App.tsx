import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BUILDING_SPECS,
  REGIONS,
  SAVE_STORAGE_KEY,
  UNIT_FOOD_UPKEEP,
  UNIT_ORDER,
  UNIT_SPECS,
  buildingUpgradeCost,
  formatGameDate,
  totalUnits,
} from './data/constants';
import { applyScenario, loadWorldData } from './data/worldData';
import {
  BuildingType,
  Country,
  Difficulty,
  GameMode,
  GameSpeed,
  GameState,
  HotseatPlayer,
  MapAnimation,
  MapMode,
  OrderModeState,
  Province,
  RegionId,
  ScenarioId,
  SecretTreaty,
  SecretTreatyKind,
  UnitType,
} from './types/game';
import { applyEncirclementAttrition, recomputeSupplyNetwork } from './engine/supplyEngine';
import {
  buildBattleForecast,
  checkCapitulations,
  declareWarBetween,
  executeAirstrike,
  executeBattle,
  executeBombardment,
  runEconomyTick,
} from './engine/combatEngine';
import { runAITurns } from './engine/aiEngine';
import { soundEngine } from './engine/soundEngine';
import { WorldMap } from './components/WorldMap';
import { TopHud } from './components/TopHud';
import { InspectorPanel } from './components/InspectorPanel';
import { EventLog } from './components/EventLog';
import {
  BattleForecastModal,
  EndGameModal,
  HotseatHandoffModal,
  SecretTreatiesModal,
  SurrenderModal,
} from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, signInWithGoogle, testFirestoreConnection } from './lib/firebase';
import {
  ensureUserProfile,
  pushRoomAction,
  subscribeRoomActions,
  subscribeRoomDetail,
  subscribeRoomSeats,
  updateSeatCountry,
  type OnlineRoom,
  type RoomAction,
  type RoomSeat,
  type UserProfile,
} from './lib/onlineService';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { StoreModal } from './components/StoreModal';
import { TutorialModal } from './components/TutorialModal';
import { OnlineRoomBar } from './components/OnlineRoomBar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { CountryClaimModal } from './components/CountryClaimModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import { isAdminAccount } from './lib/adminService';

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function createInitialState(
  scenario: ScenarioId = 'modern',
  difficulty: Difficulty = 'Normal',
  gameMode: GameMode = 'single',
  playerCountryId = 'iran',
  hotseatPlayers?: HotseatPlayer[]
): GameState {
  const world = loadWorldData();
  const countries: Record<string, Country> = {};
  const provinces: Record<string, Province> = {};
  for (const c of world.countries) countries[c.id] = c;
  for (const p of world.provinces) provinces[p.id] = p;

  const worldTension = applyScenario(countries, scenario);
  recomputeSupplyNetwork(countries, provinces);

  for (const c of Object.values(countries)) {
    const owned = Object.values(provinces).filter((p) => p.countryId === c.id);
    c.incomeTreasury = Math.round(owned.reduce((s, p) => s + p.economy + p.buildings.factory * 18, 0));
    c.incomeManpower = Math.round(owned.reduce((s, p) => s + p.manpowerBase + p.buildings.barracks * 16, 0));
    c.incomeOil = Math.round(owned.reduce((s, p) => s + p.oilProduction + p.buildings.factory * 8, 0));
    c.incomeFood = Math.round(owned.reduce((s, p) => s + p.foodProduction, 0));
    c.foodConsumption = Math.round(
      owned.reduce(
        (s, p) => s + UNIT_ORDER.reduce((uSum, u) => uSum + p.garrison[u] * UNIT_FOOD_UPKEEP[u], 0),
        0
      )
    );
    if (!Number.isFinite(c.food) || c.food <= 0) {
      c.food = Math.max(120, c.incomeFood * 6);
    }
  }

  const defaultHotseat: HotseatPlayer[] = hotseatPlayers ?? [
    { id: 'hp_1', name: 'فرمانده ۱', countryId: 'iran' },
    { id: 'hp_2', name: 'فرمانده ۲', countryId: 'turkey' },
  ];

  return {
    screen: 'TITLE',
    gameMode,
    hotseatPlayers: defaultHotseat,
    activePlayerIndex: 0,
    handoffPending: false,
    secretTreaties: [],
    turn: 1,
    year: 1405,
    month: 1,
    week: 1,
    speed: 0,
    scenario,
    difficulty,
    playerCountryId: gameMode === 'hotseat' ? defaultHotseat[0].countryId : playerCountryId,
    worldTension,
    countries,
    provinces,
    events: [
      {
        id: 'evt_init',
        turn: 1,
        dateStr: formatGameDate(1405, 1, 1),
        category: 'diplomacy',
        message: `صحنه نبرد آماده شد (${scenario === 'modern' ? 'جهان معاصر' : scenario === 'coldfront' ? 'جبهه سرد' : 'جهان چندپاره'}).`,
        tone: 'neutral',
      },
    ],
    activeSurrender: null,
    selectedCountryId: playerCountryId,
    selectedProvinceId: null,
    mapMode: 'political',
    orderMode: { type: 'none', sourceProvinceId: null },
    pendingForecast: null,
    soundEnabled: true,
    lastSavedAt: null,
  };
}

function advanceCalendar(year: number, month: number, week: number) {
  let y = year;
  let m = month;
  let w = week + 1;
  if (w > 4) {
    w = 1;
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return { year: y, month: m, week: w };
}

export default function App() {
  const [state, setState] = useState<GameState>(() => createInitialState());
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [secretsModalOpen, setSecretsModalOpen] = useState(false);
  const [secretDraftTargetId, setSecretDraftTargetId] = useState<string | null>(null);
  const [onlineLobbyOpen, setOnlineLobbyOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [authEmailVerified, setAuthEmailVerified] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeOnlineRoom, setActiveOnlineRoom] = useState<OnlineRoom | null>(null);
  const [onlineSeats, setOnlineSeats] = useState<RoomSeat[]>([]);
  const [onlineActions, setOnlineActions] = useState<RoomAction[]>([]);
  const [pendingClaimCountryId, setPendingClaimCountryId] = useState<string | null>(null);
  const appliedOnlineIdsRef = useRef<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [animations, setAnimations] = useState<MapAnimation[]>([]);
  const [cameraTarget, setCameraTarget] = useState<{
    lon: number;
    lat: number;
    zoom: number;
    nonce: number;
  } | null>(null);
  const [hasSavedGame, setHasSavedGame] = useState(() => {
    try {
      return Boolean(localStorage.getItem(SAVE_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const pushAnimations = useCallback((newAnims: MapAnimation[]) => {
    if (newAnims.length === 0) return;
    const now = performance.now();
    setAnimations((prev) => [
      ...prev.filter((a) => now - a.startedAt < a.duration),
      ...newAnims,
    ]);
  }, []);

  // Boot Firebase Auth listener & startup connectivity check
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setAuthEmail(fbUser.email ?? null);
        setAuthEmailVerified(Boolean(fbUser.emailVerified));
        await testFirestoreConnection();
        try {
          const prof = await ensureUserProfile(fbUser);
          setUserProfile(prof);
        } catch {
          setUserProfile(null);
        }
      } else {
        setAuthEmail(null);
        setAuthEmailVerified(false);
        setUserProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isAdmin = isAdminAccount(authEmail, authEmailVerified);

  const handleGoogleSignIn = useCallback(async () => {
    const fbUser = await signInWithGoogle();
    setAuthEmail(fbUser.email ?? null);
    setAuthEmailVerified(Boolean(fbUser.emailVerified));
    const prof = await ensureUserProfile(fbUser);
    setUserProfile(prof);
    showToast(`خوش آمدید، ${prof.displayName}!`);
  }, [showToast]);

  const handleEnterOnlineMatch = useCallback(
    (room: OnlineRoom, seats: RoomSeat[]) => {
      if (!userProfile) return;
      const mySeat = seats.find((s) => s.uid === userProfile.uid);
      const rawCountryId = mySeat?.countryId ?? 'unclaimed';
      const needsClaim = !rawCountryId || rawCountryId === 'unclaimed';
      const myCountryId = needsClaim ? 'iran' : rawCountryId;
      appliedOnlineIdsRef.current.clear();
      setActiveOnlineRoom(room);
      setOnlineSeats(seats);
      setOnlineActions([]);
      setOnlineLobbyOpen(false);
      setPendingClaimCountryId(null);

      const fresh = createInitialState(room.scenario, 'Normal', 'single', myCountryId);
      fresh.screen = needsClaim ? 'SELECTING' : 'PLAYING';
      fresh.speed = 0;
      fresh.selectedCountryId = needsClaim ? null : myCountryId;
      fresh.selectedProvinceId = needsClaim
        ? null
        : fresh.countries[myCountryId]?.capitalProvinceId ?? null;
      fresh.events.unshift({
        id: `onl_join_${room.id}`,
        turn: 1,
        dateStr: formatGameDate(fresh.year, fresh.month, fresh.week),
        category: 'diplomacy',
        message: `اتصال به سرور آنلاین «${room.title}» (کد: ${room.code}) برقرار شد.`,
        tone: 'positive',
      });
      setState(fresh);
      if (needsClaim) {
        setCameraTarget({ lon: 42, lat: 28, zoom: 1.85, nonce: Date.now() });
        showToast('یک کشور خالی را از روی نقشه انتخاب و تصاحب کنید.');
      } else {
        const cap = fresh.provinces[fresh.countries[myCountryId]?.capitalProvinceId];
        if (cap) {
          setCameraTarget({ lon: cap.center.lon, lat: cap.center.lat, zoom: 4.1, nonce: Date.now() });
        }
        showToast(`وارد سرور «${room.title}» شدید!`);
      }
      soundEngine.capture();
    },
    [userProfile, showToast]
  );

  const claimedCountriesMap = useMemo(() => {
    const out: Record<string, string> = {};
    if (!activeOnlineRoom) return out;
    for (const seat of onlineSeats) {
      if (seat.countryId && seat.countryId !== 'unclaimed') {
        out[seat.countryId] = seat.displayName;
      }
    }
    return out;
  }, [activeOnlineRoom, onlineSeats]);

  // Live Firestore sync while inside an active online room
  useEffect(() => {
    if (!activeOnlineRoom || !userProfile) return;
    const roomId = activeOnlineRoom.id;
    const unsubRoom = subscribeRoomDetail(roomId, (rm) => {
      if (rm) setActiveOnlineRoom(rm);
    });
    const unsubSeats = subscribeRoomSeats(roomId, (s) => setOnlineSeats(s));
    const unsubActions = subscribeRoomActions(roomId, (acts) => {
      setOnlineActions(acts);
      const freshRemote = acts.filter(
        (a) => a.actorUid !== userProfile.uid && !appliedOnlineIdsRef.current.has(a.id)
      );
      if (freshRemote.length === 0) return;

      for (const a of freshRemote) appliedOnlineIdsRef.current.add(a.id);

      setState((prev) => {
        const next = deepClone(prev);
        let changed = false;
        const dateStr = formatGameDate(next.year, next.month, next.week);
        for (const a of freshRemote) {
          if (a.type === 'attack_capture' && a.targetProvinceId && next.provinces[a.targetProvinceId]) {
            const tp = next.provinces[a.targetProvinceId];
            tp.countryId = a.actorCountryId;
            tp.cities.forEach((c) => {
              c.countryId = a.actorCountryId;
            });
            changed = true;
          } else if (a.type === 'recruit' && a.provinceId && next.provinces[a.provinceId]) {
            const u = a.detail as UnitType;
            if (UNIT_SPECS[u]) {
              next.provinces[a.provinceId].garrison[u] += UNIT_SPECS[u].recruitBatch;
              changed = true;
            }
          } else if (a.type === 'build' && a.provinceId && next.provinces[a.provinceId]) {
            const b = a.detail as BuildingType;
            if (BUILDING_SPECS[b]) {
              next.provinces[a.provinceId].buildings[b] = Math.min(5, next.provinces[a.provinceId].buildings[b] + 1);
              if (b === 'fort') next.provinces[a.provinceId].fortification = next.provinces[a.provinceId].buildings.fort;
              changed = true;
            }
          } else if (a.type === 'war_declare' && a.detail && next.countries[a.detail] && next.countries[a.actorCountryId]) {
            declareWarBetween(next.countries, a.actorCountryId, a.detail);
            changed = true;
          } else if (a.type === 'boost_supply' && next.countries[a.actorCountryId]) {
            next.countries[a.actorCountryId].treasury += 200;
            next.countries[a.actorCountryId].oil += 120;
            changed = true;
          } else if (a.type === 'country_claim') {
            changed = true;
          }
          if (a.type !== 'chat') {
            next.events.unshift({
              id: `onl_evt_${a.id}`,
              turn: a.turn,
              dateStr,
              category: a.type === 'war_declare' ? 'diplomacy' : a.type === 'attack_capture' ? 'capture' : 'economy',
              message: `[آنلاین] ${a.summary}`,
              provinceId: a.targetProvinceId || a.provinceId || undefined,
              tone: a.type === 'war_declare' ? 'danger' : 'warning',
            });
          }
        }
        if (changed) recomputeSupplyNetwork(next.countries, next.provinces);
        next.events = next.events.slice(0, 80);
        return next;
      });
    });

    return () => {
      unsubRoom();
      unsubSeats();
      unsubActions();
    };
  }, [activeOnlineRoom?.id, userProfile]);

  const countryList = useMemo(
    () =>
      Object.values(state.countries).sort(
        (a, b) => Number(b.isMajor) - Number(a.isMajor) || a.name.localeCompare(b.name, 'fa')
      ),
    [state.countries]
  );

  const humanCountryIds = useMemo(
    () =>
      state.gameMode === 'hotseat'
        ? state.hotseatPlayers.map((p) => p.countryId)
        : [state.playerCountryId],
    [state.gameMode, state.hotseatPlayers, state.playerCountryId]
  );

  const activePlayer =
    state.gameMode === 'hotseat' ? state.hotseatPlayers[state.activePlayerIndex] ?? null : null;
  const activeCountryId =
    state.gameMode === 'hotseat'
      ? activePlayer?.countryId ?? state.playerCountryId
      : state.playerCountryId;
  const activeCountry = state.countries[activeCountryId] ?? Object.values(state.countries)[0];

  const totalWorldProvinces = Object.keys(state.provinces).length;
  const ownedByActiveCount = useMemo(
    () => Object.values(state.provinces).filter((p) => p.countryId === activeCountryId).length,
    [state.provinces, activeCountryId]
  );
  const conquestPct =
    totalWorldProvinces > 0 ? (ownedByActiveCount / totalWorldProvinces) * 100 : 0;

  const pendingSecretCount = useMemo(
    () =>
      state.secretTreaties.filter(
        (t) => t.status === 'pending' && t.recipientId === activeCountryId
      ).length,
    [state.secretTreaties, activeCountryId]
  );

  const focusProvince = useCallback(
    (provinceId: string, zoom = 3.6) => {
      const p = state.provinces[provinceId];
      if (!p) return;
      setCameraTarget({
        lon: p.center.lon,
        lat: p.center.lat,
        zoom,
        nonce: Date.now() + Math.random(),
      });
    },
    [state.provinces]
  );

  const jumpToRegion = useCallback((regionId: RegionId) => {
    const r = REGIONS.find((x) => x.id === regionId);
    if (!r) return;
    setCameraTarget({
      lon: r.lon,
      lat: r.lat,
      zoom: r.zoom,
      nonce: Date.now() + Math.random(),
    });
  }, []);

  // Core Simulation Tick (runs supply BFS, attrition, economy, AI, capitulations)
  const runGlobalTick = useCallback(() => {
    const spawnedAnims: MapAnimation[] = [];
    setState((prev) => {
      if (prev.screen !== 'PLAYING' || prev.activeSurrender) return prev;
      const next = deepClone(prev);
      const cal = advanceCalendar(next.year, next.month, next.week);
      next.year = cal.year;
      next.month = cal.month;
      next.week = cal.week;
      next.turn += 1;
      const dateStr = formatGameDate(next.year, next.month, next.week);

      // 1. Supply BFS & Encirclement detection
      const newlyEncircled = recomputeSupplyNetwork(next.countries, next.provinces);
      const suffered = applyEncirclementAttrition(next.provinces);

      for (const pId of newlyEncircled.slice(0, 4)) {
        const p = next.provinces[pId];
        if (!p) continue;
        next.events.unshift({
          id: `enc_${next.turn}_${pId}`,
          turn: next.turn,
          dateStr,
          category: 'encirclement',
          message: `استان ${p.name} (${next.countries[p.countryId]?.shortName}) محاصره شد!`,
          provinceId: pId,
          countryId: p.countryId,
          tone: 'warning',
        });
      }
      if (suffered.length > 0 && suffered.some((id) => next.provinces[id]?.countryId === activeCountryId)) {
        next.events.unshift({
          id: `attr_${next.turn}`,
          turn: next.turn,
          dateStr,
          category: 'encirclement',
          message: 'نیروهای محاصره‌شده این هفته متحمل فرسایش شدند.',
          tone: 'danger',
        });
      }

      // 2. Economy, growth & secret subsidies
      runEconomyTick(next.countries, next.provinces, next.secretTreaties);

      // 3. Autonomous AI factions
      const humans =
        next.gameMode === 'hotseat'
          ? next.hotseatPlayers.map((p) => p.countryId)
          : [next.playerCountryId];
      const aiRes = runAITurns(
        next.countries,
        next.provinces,
        humans,
        next.difficulty,
        next.turn,
        dateStr,
        next.worldTension
      );
      if (aiRes.events.length > 0) {
        next.events.unshift(...aiRes.events);
      }
      spawnedAnims.push(...aiRes.animations);

      // Recompute supply again after AI captures
      recomputeSupplyNetwork(next.countries, next.provinces);

      // 4. Capitulation checks
      const { playerPrompt, aiAutoAnnexes } = checkCapitulations(
        next.countries,
        next.provinces,
        humans
      );
      for (const offer of aiAutoAnnexes) {
        const loser = next.countries[offer.loserId];
        const winner = next.countries[offer.winnerId];
        if (!loser || !winner) continue;
        for (const pId of offer.remainingProvinceIds) {
          next.provinces[pId].countryId = winner.id;
          next.provinces[pId].cities.forEach((c) => {
            c.countryId = winner.id;
          });
        }
        loser.capitulated = true;
        next.worldTension = Math.min(100, next.worldTension + 8);
        next.events.unshift({
          id: `cap_${next.turn}_${loser.id}`,
          turn: next.turn,
          dateStr,
          category: 'capitulation',
          message: `${loser.name} در برابر ${winner.name} تسلیم شد.`,
          tone: 'warning',
        });
      }
      if (playerPrompt) {
        next.activeSurrender = playerPrompt;
        next.speed = 0;
        soundEngine.warAlert();
      }

      // 5. Check global Victory / Defeat
      const totalProvs = Object.keys(next.provinces).length;
      const leaderProvs = Object.values(next.provinces).filter(
        (p) => p.countryId === next.playerCountryId
      ).length;
      if (next.gameMode === 'single') {
        if (leaderProvs === 0) {
          next.screen = 'DEFEAT';
          next.speed = 0;
        } else if (leaderProvs / totalProvs >= 0.55) {
          next.screen = 'VICTORY';
          next.speed = 0;
        }
      }

      // Trim log safely
      next.events = next.events.slice(0, 80);

      // Hotseat wraps back to Player 0 with handoff curtain
      if (next.gameMode === 'hotseat') {
        next.activePlayerIndex = 0;
        next.playerCountryId = next.hotseatPlayers[0].countryId;
        next.handoffPending = true;
        next.selectedProvinceId = null;
        next.orderMode = { type: 'none', sourceProvinceId: null };
      }

      return next;
    });
    if (spawnedAnims.length > 0) pushAnimations(spawnedAnims);
    soundEngine.turnChime();
  }, [activeCountryId, pushAnimations]);

  // Turn advance handler (handles Hotseat handoff AND Online Room sync!)
  const handleEndTurn = useCallback(() => {
    if (state.activeSurrender) return;
    setSecretsModalOpen(false);

    if (activeOnlineRoom && userProfile) {
      pushRoomAction(
        activeOnlineRoom,
        { uid: userProfile.uid, displayName: userProfile.displayName, countryId: activeCountryId },
        {
          type: 'end_turn',
          summary: `${userProfile.displayName} نوبت خود را به پایان رساند.`,
          advanceTurn: true,
          seatCount: Math.max(1, onlineSeats.length),
        }
      ).catch(() => {});
    }

    if (state.gameMode === 'hotseat') {
      const nextIdx = state.activePlayerIndex + 1;
      if (nextIdx < state.hotseatPlayers.length) {
        soundEngine.turnChime();
        setState((prev) => ({
          ...prev,
          activePlayerIndex: nextIdx,
          playerCountryId: prev.hotseatPlayers[nextIdx].countryId,
          handoffPending: true,
          selectedProvinceId: null,
          selectedCountryId: prev.hotseatPlayers[nextIdx].countryId,
          orderMode: { type: 'none', sourceProvinceId: null },
          pendingForecast: null,
        }));
        return;
      }
    }
    runGlobalTick();
  }, [
    state.activeSurrender,
    state.gameMode,
    state.activePlayerIndex,
    state.hotseatPlayers.length,
    activeOnlineRoom,
    userProfile,
    activeCountryId,
    onlineSeats.length,
    runGlobalTick,
  ]);

  // Real-time-with-pause auto-tick (Single Player only)
  useEffect(() => {
    if (
      state.screen !== 'PLAYING' ||
      state.gameMode !== 'single' ||
      activeOnlineRoom !== null ||
      state.speed === 0 ||
      state.activeSurrender ||
      state.pendingForecast ||
      secretsModalOpen ||
      tutorialOpen ||
      storeOpen ||
      onlineLobbyOpen ||
      adminOpen
    ) {
      return;
    }
    const intervalMs = state.speed === 2 ? 1700 : 3200;
    const timer = window.setInterval(runGlobalTick, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    state.screen,
    state.gameMode,
    state.speed,
    state.activeSurrender,
    state.pendingForecast,
    secretsModalOpen,
    tutorialOpen,
    storeOpen,
    onlineLobbyOpen,
    adminOpen,
    activeOnlineRoom,
    runGlobalTick,
  ]);

  // Start New Campaign (Single Player enters SELECTING phase with empty world map!)
  const handleStartCampaign = useCallback(() => {
    soundEngine.capture();
    setPendingClaimCountryId(null);
    setState((prev) => {
      // Ensure distinct countries in hotseat mode
      let players = prev.hotseatPlayers;
      if (prev.gameMode === 'hotseat') {
        const used = new Set<string>();
        const allIds = Object.keys(prev.countries);
        players = players.map((p) => {
          let cid = p.countryId;
          if (used.has(cid)) {
            cid = allIds.find((id) => !used.has(id)) ?? cid;
          }
          used.add(cid);
          return { ...p, countryId: cid };
        });
      }
      const fresh = createInitialState(
        prev.scenario,
        prev.difficulty,
        prev.gameMode,
        prev.playerCountryId,
        players
      );
      fresh.soundEnabled = prev.soundEnabled;

      if (fresh.gameMode === 'single') {
        fresh.screen = 'SELECTING';
        fresh.speed = 0;
        fresh.selectedCountryId = null;
        fresh.selectedProvinceId = null;
        setCameraTarget({
          lon: 42,
          lat: 28,
          zoom: 1.85,
          nonce: Date.now(),
        });
      } else {
        fresh.screen = 'PLAYING';
        fresh.selectedCountryId = fresh.playerCountryId;
        fresh.selectedProvinceId = fresh.countries[fresh.playerCountryId]?.capitalProvinceId ?? null;
        fresh.handoffPending = true;
        const cap = fresh.provinces[fresh.countries[fresh.playerCountryId]?.capitalProvinceId];
        if (cap) {
          setCameraTarget({
            lon: cap.center.lon,
            lat: cap.center.lat,
            zoom: 4.35,
            nonce: Date.now(),
          });
        }
      }
      return fresh;
    });
  }, []);

  // Claim a country from the GeoWar-style CountryClaimModal (Offline OR Online)
  const handleClaimCountry = useCallback(
    async (countryId: string) => {
      const targetCountry = state.countries[countryId];
      if (!targetCountry) return;

      if (activeOnlineRoom && userProfile) {
        const holder = onlineSeats.find(
          (s) => s.countryId === countryId && s.uid !== userProfile.uid
        );
        if (holder) {
          showToast(`این کشور قبلاً توسط ${holder.displayName} تصاحب شده است.`);
          return;
        }
        try {
          await updateSeatCountry(
            activeOnlineRoom.id,
            userProfile.uid,
            countryId,
            userProfile.displayName
          );
          await pushRoomAction(
            activeOnlineRoom,
            {
              uid: userProfile.uid,
              displayName: userProfile.displayName,
              countryId,
            },
            {
              type: 'country_claim',
              detail: countryId,
              summary: `${userProfile.displayName} کشور ${targetCountry.name} را تصاحب کرد.`,
            }
          );
        } catch {
          showToast('ثبت تصاحب کشور روی سرور ناموفق بود.');
          return;
        }
      }

      setPendingClaimCountryId(null);
      setState((prev) => {
        const next = deepClone(prev);
        next.playerCountryId = countryId;
        next.selectedCountryId = countryId;
        next.selectedProvinceId = next.countries[countryId]?.capitalProvinceId ?? null;
        next.screen = 'PLAYING';
        next.speed = 0;
        recomputeSupplyNetwork(next.countries, next.provinces);
        next.events.unshift({
          id: `claim_${Date.now()}`,
          turn: next.turn,
          dateStr: formatGameDate(next.year, next.month, next.week),
          category: 'diplomacy',
          message: activeOnlineRoom
            ? `شما کشور ${targetCountry.name} را تصاحب کردید. سایر کشورها تا ورود بازیکنان دیگر خالی می‌مانند.`
            : `شما فرماندهی ${targetCountry.name} را بر عهده گرفتید. سایر کشورهای جهان تحت کنترل هوش مصنوعی فعال شدند.`,
          tone: 'positive',
        });
        return next;
      });
      setInspectorOpen(true);
      soundEngine.capture();
      const cap = state.provinces[targetCountry.capitalProvinceId];
      if (cap) {
        setCameraTarget({
          lon: cap.center.lon,
          lat: cap.center.lat,
          zoom: 4.2,
          nonce: Date.now(),
        });
      }
      showToast(`فرماندهی ${targetCountry.name} آغاز شد!`);
    },
    [state.countries, state.provinces, activeOnlineRoom, userProfile, onlineSeats, showToast]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'Escape') {
        setState((prev) => ({
          ...prev,
          orderMode: { type: 'none', sourceProvinceId: null },
          pendingForecast: null,
        }));
        setSecretsModalOpen(false);
        setOnlineLobbyOpen(false);
        setStoreOpen(false);
        setTutorialOpen(false);
        setAdminOpen(false);
      } else if (e.key === ' ' && state.screen === 'PLAYING' && state.gameMode === 'single' && !activeOnlineRoom) {
        e.preventDefault();
        setState((prev) => ({ ...prev, speed: prev.speed === 0 ? 1 : 0 }));
      } else if (e.key === 'Enter' && state.handoffPending) {
        setState((prev) => ({ ...prev, handoffPending: false }));
      } else if (e.key === 'Enter' && state.screen === 'TITLE' && !onlineLobbyOpen && !storeOpen && !tutorialOpen && !adminOpen) {
        handleStartCampaign();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.screen, state.gameMode, state.handoffPending, activeOnlineRoom, onlineLobbyOpen, storeOpen, tutorialOpen, adminOpen, handleStartCampaign]);

  // Save & Load via localStorage
  const handleSaveGame = useCallback(() => {
    try {
      const payload = { ...state, lastSavedAt: new Date().toISOString() };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
      setHasSavedGame(true);
      soundEngine.click();
      showToast('بازی در مرورگر ذخیره شد.');
    } catch {
      showToast('ذخیره بازی ناموفق بود.');
    }
  }, [state, showToast]);

  const handleLoadGame = useCallback(() => {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) {
        showToast('هیچ ذخیره قبلی یافت نشد.');
        return;
      }
      const parsed = JSON.parse(raw) as GameState;
      parsed.screen = 'PLAYING';
      parsed.pendingForecast = null;
      parsed.orderMode = { type: 'none', sourceProvinceId: null };
      soundEngine.enabled = parsed.soundEnabled ?? true;
      setState(parsed);
      soundEngine.turnChime();
      showToast(`بازی نوبت ${parsed.turn} بارگذاری شد.`);
    } catch {
      showToast('بارگذاری ذخیره ناموفق بود.');
    }
  }, [showToast]);

  // Recruit Unit
  const handleRecruit = useCallback(
    (provinceId: string, unit: UnitType) => {
      const spec = UNIT_SPECS[unit];
      setState((prev) => {
        const next = deepClone(prev);
        const p = next.provinces[provinceId];
        const c = p ? next.countries[p.countryId] : null;
        if (!p || !c || p.countryId !== activeCountryId) return prev;
        if (p.supplyStatus === 'Encircled') {
          showToast('امکان تقویت استان محاصره‌شده وجود ندارد.');
          return prev;
        }
        if (c.treasury < spec.costMoney || c.manpower < spec.costManpower || c.oil < spec.costOil) {
          showToast('منابع کافی نیست.');
          return prev;
        }
        c.treasury -= spec.costMoney;
        c.manpower -= spec.costManpower;
        c.oil -= spec.costOil;
        p.garrison[unit] += spec.recruitBatch;
        recomputeSupplyNetwork(next.countries, next.provinces);
        return next;
      });
      if (activeOnlineRoom && userProfile) {
        pushRoomAction(
          activeOnlineRoom,
          { uid: userProfile.uid, displayName: userProfile.displayName, countryId: activeCountryId },
          {
            type: 'recruit',
            provinceId,
            detail: unit,
            summary: `${userProfile.displayName} یگان ${spec.name} را اعزام کرد.`,
          }
        ).catch(() => {});
      }
      soundEngine.click();
    },
    [activeCountryId, activeOnlineRoom, userProfile, showToast]
  );

  // Build / Upgrade Infrastructure
  const handleBuild = useCallback(
    (provinceId: string, building: BuildingType) => {
      setState((prev) => {
        const next = deepClone(prev);
        const p = next.provinces[provinceId];
        const c = p ? next.countries[p.countryId] : null;
        if (!p || !c || p.countryId !== activeCountryId) return prev;
        const lv = p.buildings[building];
        const spec = BUILDING_SPECS[building];
        if (lv >= spec.maxLevel) return prev;
        const cost = buildingUpgradeCost(building, lv);
        if (c.treasury < cost) {
          showToast('بودجه خزانه کافی نیست.');
          return prev;
        }
        c.treasury -= cost;
        p.buildings[building] += 1;
        if (building === 'fort') p.fortification = p.buildings.fort;
        if (building === 'supplyHub') p.infrastructure = Math.min(5, p.infrastructure + 1);
        recomputeSupplyNetwork(next.countries, next.provinces);
        const dateStr = formatGameDate(next.year, next.month, next.week);
        next.events.unshift({
          id: `bld_${next.turn}_${Date.now()}`,
          turn: next.turn,
          dateStr,
          category: 'economy',
          message: `${spec.name} در ${p.name} به سطح ${p.buildings[building]} ارتقا یافت.`,
          provinceId,
          tone: 'positive',
        });
        return next;
      });
      if (activeOnlineRoom && userProfile) {
        pushRoomAction(
          activeOnlineRoom,
          { uid: userProfile.uid, displayName: userProfile.displayName, countryId: activeCountryId },
          {
            type: 'build',
            provinceId,
            detail: building,
            summary: `${userProfile.displayName} یک ${BUILDING_SPECS[building].name} ساخت/ارتقا داد.`,
          }
        ).catch(() => {});
      }
      soundEngine.build();
    },
    [activeCountryId, activeOnlineRoom, userProfile, showToast]
  );

  // Handle clicking target province during an Order Mode
  const handleOrderTargetClick = useCallback(
    (targetId: string) => {
      const { type, sourceProvinceId } = state.orderMode;
      if (!sourceProvinceId || type === 'none') return;
      const src = state.provinces[sourceProvinceId];
      const tgt = state.provinces[targetId];
      if (!src || !tgt) return;

      if (type === 'move') {
        setState((prev) => {
          const next = deepClone(prev);
          const s = next.provinces[sourceProvinceId];
          const t = next.provinces[targetId];
          if (!s || !t || s.countryId !== t.countryId) return prev;
          for (const u of UNIT_ORDER) {
            const moveAmt = Math.floor(s.garrison[u] * 0.5);
            if (moveAmt > 0) {
              s.garrison[u] -= moveAmt;
              t.garrison[u] += moveAmt;
            }
          }
          next.orderMode = { type: 'none', sourceProvinceId: null };
          next.selectedProvinceId = targetId;
          recomputeSupplyNetwork(next.countries, next.provinces);
          return next;
        });
        pushAnimations([
          {
            id: `mv_${Date.now()}`,
            kind: 'attack',
            fromLon: src.center.lon,
            fromLat: src.center.lat,
            toLon: tgt.center.lon,
            toLat: tgt.center.lat,
            color: '#34d399',
            startedAt: performance.now(),
            duration: 900,
          },
        ]);
        soundEngine.click();
        showToast(`نیروها به ${tgt.name} منتقل شدند.`);
        return;
      }

      if (type === 'bombard') {
        soundEngine.artillery();
        setState((prev) => {
          const next = deepClone(prev);
          const s = next.provinces[sourceProvinceId];
          const t = next.provinces[targetId];
          if (!s || !t) return prev;
          const msg = executeBombardment(s, t, next.countries, next.turn);
          next.events.unshift({
            id: `bmb_${Date.now()}`,
            turn: next.turn,
            dateStr: formatGameDate(next.year, next.month, next.week),
            category: 'battle',
            message: msg,
            provinceId: targetId,
            tone: 'warning',
          });
          next.orderMode = { type: 'none', sourceProvinceId: null };
          next.worldTension = Math.min(100, next.worldTension + 2);
          return next;
        });
        pushAnimations([
          {
            id: `bmb_anim_${Date.now()}`,
            kind: 'bombard',
            fromLon: src.center.lon,
            fromLat: src.center.lat,
            toLon: tgt.center.lon,
            toLat: tgt.center.lat,
            color: '#f59e0b',
            startedAt: performance.now(),
            duration: 1000,
          },
        ]);
        return;
      }

      if (type === 'airstrike') {
        soundEngine.airstrike();
        setState((prev) => {
          const next = deepClone(prev);
          const s = next.provinces[sourceProvinceId];
          const t = next.provinces[targetId];
          if (!s || !t) return prev;
          const msg = executeAirstrike(s, t, next.countries, next.turn);
          next.events.unshift({
            id: `air_${Date.now()}`,
            turn: next.turn,
            dateStr: formatGameDate(next.year, next.month, next.week),
            category: 'airstrike',
            message: msg,
            provinceId: targetId,
            tone: 'warning',
          });
          next.orderMode = { type: 'none', sourceProvinceId: null };
          next.worldTension = Math.min(100, next.worldTension + 3);
          return next;
        });
        pushAnimations([
          {
            id: `air_anim_${Date.now()}`,
            kind: 'airstrike',
            fromLon: src.center.lon,
            fromLat: src.center.lat,
            toLon: tgt.center.lon,
            toLat: tgt.center.lat,
            color: '#a78bfa',
            startedAt: performance.now(),
            duration: 1200,
          },
        ]);
        return;
      }

      // Ground Assault, Amphibious Raid, or Airborne Drop -> show Battle Forecast first!
      const mode = type === 'amphibious' ? 'amphibious' : type === 'airborne' ? 'airborne' : 'ground';
      const forecast = buildBattleForecast(
        activeCountryId,
        [sourceProvinceId],
        targetId,
        state.provinces,
        mode,
        state.secretTreaties
      );
      if (forecast) {
        soundEngine.click();
        setState((prev) => ({
          ...prev,
          pendingForecast: forecast,
          orderMode: { type: 'none', sourceProvinceId: null },
        }));
      }
    },
    [state.orderMode, state.provinces, state.secretTreaties, activeCountryId, pushAnimations, showToast]
  );

  // Toggle multi-direction Flanking source in Battle Forecast modal
  const handleToggleForecastSource = useCallback((sourceId: string) => {
    setState((prev) => {
      const fc = prev.pendingForecast;
      if (!fc) return prev;
      let ids = fc.sourceProvinceIds.includes(sourceId)
        ? fc.sourceProvinceIds.filter((id) => id !== sourceId)
        : [...fc.sourceProvinceIds, sourceId];
      if (ids.length === 0) return prev;
      const updated = buildBattleForecast(
        fc.attackerCountryId,
        ids,
        fc.targetProvinceId,
        prev.provinces,
        fc.mode,
        prev.secretTreaties
      );
      return updated ? { ...prev, pendingForecast: updated } : prev;
    });
  }, []);

  // Commit Battle Forecast
  const handleConfirmBattle = useCallback(() => {
    const fc = state.pendingForecast;
    if (!fc) return;
    const src = state.provinces[fc.sourceProvinceIds[0]];
    const tgt = state.provinces[fc.targetProvinceId];

    setState((prev) => {
      const next = deepClone(prev);
      const res = executeBattle(fc, next.countries, next.provinces, next.turn);
      const dateStr = formatGameDate(next.year, next.month, next.week);
      next.events.unshift({
        id: `bat_${Date.now()}`,
        turn: next.turn,
        dateStr,
        category: res.captured ? 'capture' : 'battle',
        message: res.summary,
        provinceId: fc.targetProvinceId,
        tone: res.captured ? 'positive' : 'warning',
      });
      next.worldTension = Math.min(100, next.worldTension + (res.captured ? 4 : 2));
      next.pendingForecast = null;
      next.selectedProvinceId = fc.targetProvinceId;

      recomputeSupplyNetwork(next.countries, next.provinces);

      const { playerPrompt } = checkCapitulations(
        next.countries,
        next.provinces,
        humanCountryIds
      );
      if (playerPrompt) {
        next.activeSurrender = playerPrompt;
        next.speed = 0;
        soundEngine.warAlert();
      } else if (res.captured) {
        soundEngine.capture();
        if (activeOnlineRoom && userProfile) {
          pushRoomAction(
            activeOnlineRoom,
            { uid: userProfile.uid, displayName: userProfile.displayName, countryId: activeCountryId },
            {
              type: 'attack_capture',
              provinceId: fc.sourceProvinceIds[0] ?? '',
              targetProvinceId: fc.targetProvinceId,
              summary: res.summary,
            }
          ).catch(() => {});
        }
      } else {
        soundEngine.artillery();
      }
      return next;
    });

    if (src && tgt) {
      pushAnimations([
        {
          id: `bat_anim_${Date.now()}`,
          kind: fc.mode === 'airborne' ? 'airborne' : 'capture',
          fromLon: src.center.lon,
          fromLat: src.center.lat,
          toLon: tgt.center.lon,
          toLat: tgt.center.lat,
          color: '#facc15',
          startedAt: performance.now(),
          duration: 1400,
        },
      ]);
    }
  }, [state.pendingForecast, state.provinces, humanCountryIds, activeOnlineRoom, userProfile, activeCountryId, pushAnimations]);

  // Resolve Capitulation Surrender Offer
  const handleResolveSurrender = useCallback((choice: 'annex' | 'puppet' | 'peace') => {
    setState((prev) => {
      if (!prev.activeSurrender) return prev;
      const next = deepClone(prev);
      const offer = next.activeSurrender!;
      const loser = next.countries[offer.loserId];
      const winner = next.countries[offer.winnerId];
      if (!loser || !winner) {
        next.activeSurrender = null;
        return next;
      }
      const dateStr = formatGameDate(next.year, next.month, next.week);

      if (choice === 'annex') {
        for (const pId of offer.remainingProvinceIds) {
          next.provinces[pId].countryId = winner.id;
          next.provinces[pId].cities.forEach((c) => {
            c.countryId = winner.id;
          });
        }
        loser.capitulated = true;
        next.worldTension = Math.min(100, next.worldTension + 12);
        next.events.unshift({
          id: `sur_${Date.now()}`,
          turn: next.turn,
          dateStr,
          category: 'capitulation',
          message: `${winner.name} کشور ${loser.name} را به‌طور کامل ضمیمه کرد!`,
          tone: 'positive',
        });
      } else if (choice === 'puppet') {
        loser.overlordId = winner.id;
        loser.diplomacy[winner.id] = { status: 'Vassal', opinion: 60, truceTurns: 20, warScore: 0 };
        winner.diplomacy[loser.id] = { status: 'Overlord', opinion: 60, truceTurns: 20, warScore: 0 };
        next.events.unshift({
          id: `sur_${Date.now()}`,
          turn: next.turn,
          dateStr,
          category: 'capitulation',
          message: `${loser.name} به دولت دست‌نشانده ${winner.name} تبدیل شد.`,
          tone: 'positive',
        });
      } else {
        loser.diplomacy[winner.id] = { status: 'Neutral', opinion: -25, truceTurns: 12, warScore: 0 };
        winner.diplomacy[loser.id] = { status: 'Neutral', opinion: -15, truceTurns: 12, warScore: 0 };
        winner.treasury += 220;
        next.worldTension = Math.max(0, next.worldTension - 10);
        next.events.unshift({
          id: `sur_${Date.now()}`,
          turn: next.turn,
          dateStr,
          category: 'diplomacy',
          message: `صلح با ${loser.name} امضا شد (+۲۲۰ دلار غرامت جنگی).`,
          tone: 'positive',
        });
      }
      next.activeSurrender = null;
      recomputeSupplyNetwork(next.countries, next.provinces);
      soundEngine.capture();
      return next;
    });
  }, []);

  // Open Diplomacy Action
  const handleDiplomacy = useCallback(
    (
      targetId: string,
      action: 'war' | 'peace' | 'alliance' | 'nap' | 'vassalize' | 'aid'
    ) => {
      setState((prev) => {
        const next = deepClone(prev);
        const me = next.countries[activeCountryId];
        const them = next.countries[targetId];
        if (!me || !them) return prev;
        const dateStr = formatGameDate(next.year, next.month, next.week);

        if (action === 'war') {
          declareWarBetween(next.countries, me.id, them.id);
          next.worldTension = Math.min(100, next.worldTension + 10);
          soundEngine.warAlert();
          next.events.unshift({
            id: `dip_${Date.now()}`,
            turn: next.turn,
            dateStr,
            category: 'diplomacy',
            message: `${me.shortName} به ${them.shortName} اعلام جنگ کرد!`,
            countryId: them.id,
            tone: 'danger',
          });
          if (activeOnlineRoom && userProfile) {
            pushRoomAction(
              activeOnlineRoom,
              { uid: userProfile.uid, displayName: userProfile.displayName, countryId: activeCountryId },
              {
                type: 'war_declare',
                detail: them.id,
                summary: `${me.shortName} به ${them.shortName} اعلام جنگ کرد!`,
              }
            ).catch(() => {});
          }
        } else if (action === 'peace') {
          const accepted = humanCountryIds.includes(them.id) || (me.diplomacy[them.id]?.warScore ?? 0) >= 15 || Math.random() < 0.55;
          if (accepted) {
            me.diplomacy[them.id] = { status: 'Neutral', opinion: -10, truceTurns: 10, warScore: 0 };
            them.diplomacy[me.id] = { status: 'Neutral', opinion: -10, truceTurns: 10, warScore: 0 };
            next.worldTension = Math.max(0, next.worldTension - 6);
            showToast(`${them.shortName} صلح را پذیرفت.`);
            next.events.unshift({
              id: `dip_${Date.now()}`,
              turn: next.turn,
              dateStr,
              category: 'diplomacy',
              message: `آتش‌بس میان ${me.shortName} و ${them.shortName} برقرار شد.`,
              tone: 'positive',
            });
          } else {
            showToast(`${them.shortName} پیشنهاد صلح را رد کرد.`);
          }
        } else if (action === 'alliance') {
          if (humanCountryIds.includes(them.id) || (me.diplomacy[them.id]?.opinion ?? 0) >= 20 || Math.random() < 0.35) {
            me.diplomacy[them.id] = { status: 'Alliance', opinion: Math.min(100, (me.diplomacy[them.id]?.opinion ?? 0) + 35), truceTurns: 0, warScore: 0 };
            them.diplomacy[me.id] = { status: 'Alliance', opinion: Math.min(100, (them.diplomacy[me.id]?.opinion ?? 0) + 35), truceTurns: 0, warScore: 0 };
            recomputeSupplyNetwork(next.countries, next.provinces);
            showToast(`اتحاد نظامی با ${them.shortName} برقرار شد!`);
            next.events.unshift({
              id: `dip_${Date.now()}`,
              turn: next.turn,
              dateStr,
              category: 'diplomacy',
              message: `${me.shortName} و ${them.shortName} اتحاد نظامی امضا کردند.`,
              tone: 'positive',
            });
          } else {
            showToast(`${them.shortName} اتحاد را نپذیرفت. با کمک مالی رابطه را تقویت کنید.`);
          }
        } else if (action === 'nap') {
          if ((me.diplomacy[them.id]?.opinion ?? 0) >= -15 || Math.random() < 0.6) {
            me.diplomacy[them.id].status = 'NAP';
            me.diplomacy[them.id].truceTurns = 12;
            them.diplomacy[me.id].status = 'NAP';
            them.diplomacy[me.id].truceTurns = 12;
            showToast(`پیمان عدم تجاوز با ${them.shortName} امضا شد.`);
          } else {
            showToast(`${them.shortName} پیمان عدم تجاوز را رد کرد.`);
          }
        } else if (action === 'vassalize') {
          const myPow = Object.values(next.provinces).filter((p) => p.countryId === me.id).reduce((s, p) => s + totalUnits(p.garrison), 0);
          const theirPow = Object.values(next.provinces).filter((p) => p.countryId === them.id).reduce((s, p) => s + totalUnits(p.garrison), 0);
          if (myPow > theirPow * 1.9 && (me.diplomacy[them.id]?.opinion ?? 0) >= 10) {
            them.overlordId = me.id;
            me.diplomacy[them.id].status = 'Overlord';
            them.diplomacy[me.id].status = 'Vassal';
            showToast(`${them.shortName} تابعیت را پذیرفت!`);
          } else {
            showToast(`${them.shortName} درخواست تابعیت را رد کرد.`);
          }
        } else if (action === 'aid') {
          if (me.treasury < 60) return prev;
          me.treasury -= 60;
          them.treasury += 60;
          me.diplomacy[them.id].opinion = Math.min(100, (me.diplomacy[them.id]?.opinion ?? 0) + 25);
          them.diplomacy[me.id].opinion = Math.min(100, (them.diplomacy[me.id]?.opinion ?? 0) + 25);
          showToast(`۶۰ دلار کمک به ${them.shortName} ارسال شد (+۲۵ رابطه).`);
        }
        soundEngine.click();
        return next;
      });
    },
    [activeCountryId, humanCountryIds, activeOnlineRoom, userProfile, showToast]
  );

  const handleApplySupplyDrop = useCallback(() => {
    setState((prev) => {
      const next = deepClone(prev);
      const c = next.countries[activeCountryId];
      if (!c) return prev;
      c.treasury += 200;
      c.oil += 120;
      next.events.unshift({
        id: `drop_${Date.now()}`,
        turn: next.turn,
        dateStr: formatGameDate(next.year, next.month, next.week),
        category: 'economy',
        message: 'بسته تدارکات فوری دریافت شد (+۲۰۰ خزانه، +۱۲۰ نفت).',
        tone: 'positive',
      });
      return next;
    });
    if (activeOnlineRoom && userProfile) {
      pushRoomAction(
        activeOnlineRoom,
        { uid: userProfile.uid, displayName: userProfile.displayName, countryId: activeCountryId },
        {
          type: 'boost_supply',
          summary: `${userProfile.displayName} بسته تدارکات فوری فعال کرد.`,
        }
      ).catch(() => {});
    }
    showToast('بسته تدارکات فوری به خزانه اضافه شد!');
  }, [activeCountryId, activeOnlineRoom, userProfile, showToast]);

  // Secret Diplomatic Treaty Actions
  const handleProposeSecret = useCallback(
    (draft: {
      kind: SecretTreatyKind;
      recipientId: string;
      targetCountryId?: string;
      moneyPerTurn?: number;
      oilPerTurn?: number;
      terms: string;
    }) => {
      soundEngine.secret();
      setState((prev) => {
        const next = deepClone(prev);
        const isRecipientHuman = humanCountryIds.includes(draft.recipientId);
        const autoAcceptAI =
          !isRecipientHuman &&
          (draft.kind === 'secret_subsidy' ||
            (next.countries[activeCountryId]?.diplomacy[draft.recipientId]?.opinion ?? 0) >= -20);

        const treaty: SecretTreaty = {
          id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: draft.kind,
          proposerId: activeCountryId,
          recipientId: draft.recipientId,
          targetCountryId: draft.targetCountryId,
          moneyPerTurn: draft.moneyPerTurn,
          oilPerTurn: draft.oilPerTurn,
          terms: draft.terms,
          status: isRecipientHuman ? 'pending' : autoAcceptAI ? 'active' : 'rejected',
          createdTurn: next.turn,
          durationTurns: 12,
          visibleTo: [activeCountryId, draft.recipientId],
        };
        next.secretTreaties.unshift(treaty);

        const dateStr = formatGameDate(next.year, next.month, next.week);
        next.events.unshift({
          id: `secevt_${Date.now()}`,
          turn: next.turn,
          dateStr,
          category: 'secret',
          message: isRecipientHuman
            ? `سند محرمانه به ${next.countries[draft.recipientId]?.shortName} ارسال شد.`
            : autoAcceptAI
              ? `${next.countries[draft.recipientId]?.shortName} پیمان مخفی شما را امضا کرد.`
              : `${next.countries[draft.recipientId]?.shortName} پیشنهاد مخفی را رد کرد.`,
          tone: 'warning',
          visibleTo: [activeCountryId, draft.recipientId],
        });
        return next;
      });
      showToast('پیام محرمانه ارسال شد.');
    },
    [activeCountryId, humanCountryIds, showToast]
  );

  const handleRespondSecret = useCallback((treatyId: string, accept: boolean) => {
    soundEngine.secret();
    setState((prev) => {
      const next = deepClone(prev);
      const t = next.secretTreaties.find((x) => x.id === treatyId);
      if (!t || t.recipientId !== activeCountryId) return prev;
      t.status = accept ? 'active' : 'rejected';
      const dateStr = formatGameDate(next.year, next.month, next.week);
      next.events.unshift({
        id: `secresp_${Date.now()}`,
        turn: next.turn,
        dateStr,
        category: 'secret',
        message: accept
          ? `${next.countries[activeCountryId]?.shortName} پیمان مخفی شما را امضا کرد.`
          : `${next.countries[activeCountryId]?.shortName} پیمان مخفی شما را رد کرد.`,
        tone: accept ? 'positive' : 'warning',
        visibleTo: [t.proposerId, t.recipientId],
      });
      return next;
    });
  }, [activeCountryId]);

  const handleExposeSecret = useCallback((treatyId: string) => {
    soundEngine.warAlert();
    setState((prev) => {
      const next = deepClone(prev);
      const t = next.secretTreaties.find((x) => x.id === treatyId);
      if (!t) return prev;
      t.status = 'exposed';
      t.visibleTo = Object.keys(next.countries);
      next.worldTension = Math.min(100, next.worldTension + 8);
      next.events.unshift({
        id: `secexp_${Date.now()}`,
        turn: next.turn,
        dateStr: formatGameDate(next.year, next.month, next.week),
        category: 'diplomacy',
        message: `افشاگری: پیمان مخفی بین ${next.countries[t.proposerId]?.shortName} و ${next.countries[t.recipientId]?.shortName} لو رفت!`,
        tone: 'danger',
      });
      return next;
    });
  }, []);

  const handleBreakSecret = useCallback((treatyId: string) => {
    soundEngine.warAlert();
    setState((prev) => {
      const next = deepClone(prev);
      const t = next.secretTreaties.find((x) => x.id === treatyId);
      if (!t) return prev;
      t.status = 'broken';
      const otherId = t.proposerId === activeCountryId ? t.recipientId : t.proposerId;
      if (next.countries[otherId]?.diplomacy[activeCountryId]) {
        next.countries[otherId].diplomacy[activeCountryId].opinion -= 40;
      }
      next.events.unshift({
        id: `secbrk_${Date.now()}`,
        turn: next.turn,
        dateStr: formatGameDate(next.year, next.month, next.week),
        category: 'secret',
        message: `${next.countries[activeCountryId]?.shortName} پیمان مخفی شما را نقض کرد.`,
        tone: 'danger',
        visibleTo: [t.proposerId, t.recipientId],
      });
      return next;
    });
  }, [activeCountryId]);

  const dateStr = formatGameDate(state.year, state.month, state.week);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0f17] text-[#e6edf5]">
      {/* Full-Viewport Live Interactive HTML5 Canvas World Map */}
      <WorldMap
        countries={state.countries}
        provinces={state.provinces}
        activePlayerCountryId={activeCountryId}
        humanCountryIds={humanCountryIds}
        secretTreaties={state.secretTreaties}
        selectedProvinceId={state.selectedProvinceId}
        selectedCountryId={state.selectedCountryId}
        mapMode={state.mapMode}
        orderMode={state.orderMode}
        animations={animations}
        isTitleBackdrop={state.screen === 'TITLE'}
        isSelectionMode={state.screen === 'SELECTING'}
        isOnlineMatch={Boolean(activeOnlineRoom)}
        claimedCountries={claimedCountriesMap}
        activeBorderTheme={userProfile?.activeBorderTheme ?? 'default'}
        cameraTarget={cameraTarget}
        onSelectProvince={(pId) => {
          soundEngine.click();
          const p = state.provinces[pId];
          if (!p) return;
          if (state.screen === 'SELECTING') {
            setPendingClaimCountryId(p.countryId);
            setState((prev) => ({
              ...prev,
              selectedProvinceId: null,
              selectedCountryId: p.countryId,
            }));
            return;
          }
          setState((prev) => ({
            ...prev,
            selectedProvinceId: pId,
            selectedCountryId: p.countryId,
          }));
          setInspectorOpen(true);
        }}
        onBackgroundClick={() => {
          setState((prev) => ({
            ...prev,
            selectedProvinceId: null,
            orderMode: { type: 'none', sourceProvinceId: null },
          }));
        }}
        onOrderTargetClick={handleOrderTargetClick}
      />

      {/* Empty-World Country Selection Banner */}
      {state.screen === 'SELECTING' && (
        <div className="pointer-events-none fixed top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2.5 rounded-md bg-[#081224]/95 border border-amber-500/55 shadow-2xl max-w-[94vw]">
          <div className="text-right">
            <div className="text-sm font-bold text-amber-300">
              {activeOnlineRoom
                ? `انتخاب کشور روی نقشه آنلاین (${activeOnlineRoom.title})`
                : 'انتخاب کشور خالی از روی نقشه جهان'}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              {activeOnlineRoom
                ? 'روی هر کشور خالی کلیک کنید تا آمار نظامی، غذایی و اقتصادی آن نمایش داده شود. سایر کشورها تا ورود بازیکنان دیگر خالی می‌مانند.'
                : 'روی هر کشوری کلیک کنید تا آمار نظامی، غذایی و اقتصادی آن نمایش داده شود؛ با پذیرش شما، سایر کشورها با هوش مصنوعی فعال می‌شوند.'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPendingClaimCountryId(null);
              setActiveOnlineRoom(null);
              setState((prev) => ({ ...prev, screen: 'TITLE', speed: 0 }));
            }}
            className="pointer-events-auto px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold shrink-0 whitespace-nowrap"
          >
            بازگشت
          </button>
        </div>
      )}

      {/* Country Claim Inspection Modal */}
      {pendingClaimCountryId && state.countries[pendingClaimCountryId] && (
        <CountryClaimModal
          country={state.countries[pendingClaimCountryId]}
          provinces={Object.values(state.provinces)}
          claimedByName={
            activeOnlineRoom
              ? onlineSeats.find((s) => s.countryId === pendingClaimCountryId)?.displayName ?? null
              : null
          }
          isOwnClaim={Boolean(
            activeOnlineRoom &&
              userProfile &&
              onlineSeats.find((s) => s.countryId === pendingClaimCountryId)?.uid === userProfile.uid
          )}
          isOnline={Boolean(activeOnlineRoom)}
          onConfirm={handleClaimCountry}
          onClose={() => setPendingClaimCountryId(null)}
        />
      )}

      {/* Title Screen Overlay */}
      {state.screen === 'TITLE' && (
        <TitleScreen
          countries={countryList}
          gameMode={state.gameMode}
          onSetGameMode={(m) => setState((prev) => ({ ...prev, gameMode: m }))}
          scenario={state.scenario}
          onSetScenario={(s) => setState((prev) => ({ ...prev, scenario: s }))}
          difficulty={state.difficulty}
          onSetDifficulty={(d) => setState((prev) => ({ ...prev, difficulty: d }))}
          selectedCountryId={state.playerCountryId}
          onSetSelectedCountryId={(id) =>
            setState((prev) => ({ ...prev, playerCountryId: id }))
          }
          hotseatPlayers={state.hotseatPlayers}
          onUpdateHotseatPlayer={(idx, patch) =>
            setState((prev) => ({
              ...prev,
              hotseatPlayers: prev.hotseatPlayers.map((p, i) =>
                i === idx ? { ...p, ...patch } : p
              ),
            }))
          }
          onAddHotseatPlayer={() =>
            setState((prev) => {
              if (prev.hotseatPlayers.length >= 4) return prev;
              const used = new Set(prev.hotseatPlayers.map((p) => p.countryId));
              const nextCid =
                Object.keys(prev.countries).find((id) => !used.has(id)) ?? 'china';
              return {
                ...prev,
                hotseatPlayers: [
                  ...prev.hotseatPlayers,
                  {
                    id: `hp_${Date.now()}`,
                    name: `فرمانده ${prev.hotseatPlayers.length + 1}`,
                    countryId: nextCid,
                  },
                ],
              };
            })
          }
          onRemoveHotseatPlayer={(idx) =>
            setState((prev) => ({
              ...prev,
              hotseatPlayers: prev.hotseatPlayers.filter((_, i) => i !== idx),
            }))
          }
          hasSavedGame={hasSavedGame}
          userProfile={userProfile}
          onStart={() => {
            setActiveOnlineRoom(null);
            handleStartCampaign();
          }}
          onLoadSave={() => {
            setActiveOnlineRoom(null);
            handleLoadGame();
          }}
          onOpenOnline={() => setOnlineLobbyOpen(true)}
          onOpenStore={() => setStoreOpen(true)}
          onOpenTutorial={() => setTutorialOpen(true)}
          isAdmin={isAdmin}
          onOpenAdmin={() => setAdminOpen(true)}
        />
      )}

      {/* Active Playing HUD */}
      {state.screen === 'PLAYING' && activeCountry && (
        <>
          <div className="pointer-events-none absolute inset-0 flex flex-col">
            <TopHud
              year={state.year}
              month={state.month}
              week={state.week}
              turn={state.turn}
              speed={state.speed}
              gameMode={state.gameMode}
              activePlayer={activePlayer}
              activeCountry={activeCountry}
              conquestPct={conquestPct}
              worldTension={state.worldTension}
              mapMode={state.mapMode}
              soundEnabled={state.soundEnabled}
              pendingSecretCount={pendingSecretCount}
              userGems={userProfile ? userProfile.gems : null}
              isOnlineMatch={Boolean(activeOnlineRoom)}
              onSetSpeed={(s: GameSpeed) => setState((prev) => ({ ...prev, speed: s }))}
              onNextTurn={handleEndTurn}
              onSetMapMode={(m: MapMode) => {
                soundEngine.click();
                setState((prev) => ({ ...prev, mapMode: m }));
              }}
              onToggleSound={() =>
                setState((prev) => {
                  const nextVal = !prev.soundEnabled;
                  soundEngine.enabled = nextVal;
                  return { ...prev, soundEnabled: nextVal };
                })
              }
              onSave={handleSaveGame}
              onLoad={handleLoadGame}
              onOpenSecrets={() => {
                setSecretDraftTargetId(null);
                setSecretsModalOpen(true);
              }}
              onOpenOnline={() => setOnlineLobbyOpen(true)}
              onOpenStore={() => setStoreOpen(true)}
              onOpenTutorial={() => setTutorialOpen(true)}
              isAdmin={isAdmin}
              onOpenAdmin={() => setAdminOpen(true)}
              onSelectOwnCountry={() => {
                setState((prev) => ({
                  ...prev,
                  selectedProvinceId: null,
                  selectedCountryId: activeCountryId,
                }));
                setInspectorOpen(true);
              }}
              onReturnTitle={() => {
                setActiveOnlineRoom(null);
                setState((prev) => ({ ...prev, screen: 'TITLE', speed: 0 }));
              }}
            />
          </div>

          <InspectorPanel
            open={inspectorOpen}
            onToggleOpen={() => setInspectorOpen((v) => !v)}
            countries={state.countries}
            provinces={state.provinces}
            activePlayerCountryId={activeCountryId}
            humanCountryIds={humanCountryIds}
            secretTreaties={state.secretTreaties}
            selectedProvinceId={state.selectedProvinceId}
            selectedCountryId={state.selectedCountryId}
            orderMode={state.orderMode}
            onSetOrderMode={(mode: OrderModeState) =>
              setState((prev) => ({ ...prev, orderMode: mode }))
            }
            onRecruit={handleRecruit}
            onBuild={handleBuild}
            onDiplomacy={handleDiplomacy}
            onOpenSecretDraft={(targetId) => {
              setSecretDraftTargetId(targetId);
              setSecretsModalOpen(true);
            }}
            onSelectProvince={(pId) => {
              setState((prev) => ({ ...prev, selectedProvinceId: pId }));
              focusProvince(pId);
            }}
          />

          <EventLog
            events={state.events}
            activePlayerCountryId={activeCountryId}
            onJumpToProvince={(pId) => {
              setState((prev) => ({ ...prev, selectedProvinceId: pId }));
              focusProvince(pId);
            }}
            onJumpToRegion={jumpToRegion}
          />

          {/* Subtle Toast */}
          {toast && (
            <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded bg-[#0e1627]/95 border border-sky-500/50 text-xs text-sky-100 shadow-lg">
              {toast}
            </div>
          )}

          {/* Hotseat Turn Privacy Curtain */}
          {state.gameMode === 'hotseat' && state.handoffPending && activePlayer && (
            <HotseatHandoffModal
              nextPlayer={activePlayer}
              nextCountry={activeCountry}
              pendingSecretsForNext={pendingSecretCount}
              dateStr={dateStr}
              onAssumeCommand={() => {
                soundEngine.click();
                setState((prev) => ({ ...prev, handoffPending: false }));
                const cap = state.countries[activeCountry.id]?.capitalProvinceId;
                if (cap) focusProvince(cap, 2.8);
              }}
            />
          )}

          {/* Battle Forecast Modal */}
          {state.pendingForecast && (
            <BattleForecastModal
              forecast={state.pendingForecast}
              countries={state.countries}
              provinces={state.provinces}
              onToggleSource={handleToggleForecastSource}
              onConfirm={handleConfirmBattle}
              onCancel={() => setState((prev) => ({ ...prev, pendingForecast: null }))}
            />
          )}

          {/* Capitulation / Surrender Modal */}
          {state.activeSurrender && (
            <SurrenderModal
              offer={state.activeSurrender}
              countries={state.countries}
              onResolve={handleResolveSurrender}
            />
          )}

          {/* Secret Diplomatic Treaties Modal */}
          {secretsModalOpen && (
            <SecretTreatiesModal
              activePlayerCountryId={activeCountryId}
              humanCountryIds={humanCountryIds}
              countries={state.countries}
              treaties={state.secretTreaties}
              initialTargetId={secretDraftTargetId}
              onClose={() => setSecretsModalOpen(false)}
              onPropose={handleProposeSecret}
              onRespond={handleRespondSecret}
              onExpose={handleExposeSecret}
              onBreak={handleBreakSecret}
            />
          )}
        </>
      )}

      {/* Live Online Room Status Bar & Chat */}
      {(state.screen === 'PLAYING' || state.screen === 'SELECTING') && activeOnlineRoom && userProfile && (
        <OnlineRoomBar
          room={activeOnlineRoom}
          seats={onlineSeats}
          actions={onlineActions}
          myUid={userProfile.uid}
          countries={state.countries}
          onSendChat={async (txt) => {
            await pushRoomAction(
              activeOnlineRoom,
              { uid: userProfile.uid, displayName: userProfile.displayName, countryId: activeCountryId },
              { type: 'chat', summary: txt }
            );
          }}
          onLeave={() => {
            setActiveOnlineRoom(null);
            showToast('از اتاق آنلاین خارج شدید.');
          }}
        />
      )}

      {/* Online Multiplayer Servers Lobby Modal */}
      {onlineLobbyOpen && (
        <OnlineLobbyModal
          countries={countryList}
          authReady={authReady}
          userProfile={userProfile}
          onSignIn={handleGoogleSignIn}
          onClose={() => setOnlineLobbyOpen(false)}
          onEnterMatch={handleEnterOnlineMatch}
        />
      )}

      {/* In-App Store Modal */}
      {storeOpen && (
        <StoreModal
          authReady={authReady}
          userProfile={userProfile}
          onSignIn={handleGoogleSignIn}
          onProfileUpdated={(next) => setUserProfile(next)}
          onApplySupplyDrop={handleApplySupplyDrop}
          onClose={() => setStoreOpen(false)}
        />
      )}

      {/* Complete Game Tutorial & Encyclopedia Modal */}
      {tutorialOpen && <TutorialModal onClose={() => setTutorialOpen(false)} />}

      {/* Owner-Only Admin Management Panel */}
      {adminOpen && isAdmin && userProfile && (
        <AdminPanelModal
          currentUid={userProfile.uid}
          onSelfUpdated={(updated) => setUserProfile(updated)}
          onClose={() => setAdminOpen(false)}
        />
      )}

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Victory / Defeat Modal */}
      {(state.screen === 'VICTORY' || state.screen === 'DEFEAT') && activeCountry && (
        <EndGameModal
          victory={state.screen === 'VICTORY'}
          countryName={activeCountry.name}
          turn={state.turn}
          conquestPct={conquestPct}
          onRestart={() => setState(createInitialState(state.scenario, state.difficulty, state.gameMode, state.playerCountryId, state.hotseatPlayers))}
        />
      )}
    </div>
  );
}
