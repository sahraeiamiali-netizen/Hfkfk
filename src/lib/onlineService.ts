import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { type BorderThemeId, type StoreProduct } from './storeCatalog';
import { type ScenarioId } from '../types/game';

export interface UserProfile {
  uid: string;
  displayName: string;
  gems: number;
  isVip: boolean;
  ownedPackIds: string[];
  activeBorderTheme: BorderThemeId;
  wins: number;
  matchesPlayed: number;
}

export interface PurchaseReceipt {
  id: string;
  uid: string;
  productId: string;
  productTitle: string;
  kind: StoreProduct['kind'];
  priceLabel: string;
  gemsGranted: number;
  mode: 'sandbox' | 'admin_manual';
}

export type ServerRegion = 'middle_east' | 'europe' | 'global';

export interface OnlineRoom {
  id: string;
  code: string;
  title: string;
  serverRegion: ServerRegion;
  scenario: ScenarioId;
  status: 'waiting' | 'active' | 'finished';
  hostUid: string;
  maxPlayers: number;
  turn: number;
  activeSeatIndex: number;
  playerUids: string[];
  lastActionSummary: string;
  winnerUid: string;
}

export interface RoomSeat {
  uid: string;
  roomId: string;
  displayName: string;
  countryId: string;
  seatIndex: number;
  isHost: boolean;
  isVip: boolean;
  ready: boolean;
}

export type RoomActionType =
  | 'attack_capture'
  | 'recruit'
  | 'build'
  | 'war_declare'
  | 'end_turn'
  | 'chat'
  | 'boost_supply'
  | 'country_claim';

export interface RoomAction {
  id: string;
  roomId: string;
  actorUid: string;
  actorName: string;
  actorCountryId: string;
  turn: number;
  type: RoomActionType;
  provinceId: string;
  targetProvinceId: string;
  detail: string;
  summary: string;
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function cleanDisplayName(raw: string | null | undefined): string {
  const trimmed = (raw || 'فرمانده').trim().slice(0, 40);
  return trimmed.length >= 1 ? trimmed : 'فرمانده';
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        uid: user.uid,
        displayName: String(d.displayName ?? 'فرمانده'),
        gems: Number(d.gems ?? 0),
        isVip: Boolean(d.isVip),
        ownedPackIds: Array.isArray(d.ownedPackIds) ? d.ownedPackIds.map(String) : [],
        activeBorderTheme: (d.activeBorderTheme as BorderThemeId) || 'default',
        wins: Number(d.wins ?? 0),
        matchesPlayed: Number(d.matchesPlayed ?? 0),
      };
    }

    const fresh = {
      uid: user.uid,
      displayName: cleanDisplayName(user.displayName),
      gems: 100,
      isVip: false,
      ownedPackIds: [] as string[],
      activeBorderTheme: 'default' as BorderThemeId,
      wins: 0,
      matchesPlayed: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, fresh);
    return {
      uid: fresh.uid,
      displayName: fresh.displayName,
      gems: fresh.gems,
      isVip: fresh.isVip,
      ownedPackIds: fresh.ownedPackIds,
      activeBorderTheme: fresh.activeBorderTheme,
      wins: fresh.wins,
      matchesPlayed: fresh.matchesPlayed,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setActiveBorderTheme(
  uid: string,
  theme: BorderThemeId
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activeBorderTheme: theme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function purchaseStoreProduct(
  profile: UserProfile,
  product: StoreProduct
): Promise<UserProfile> {
  const userPath = `users/${profile.uid}`;
  const purchaseId = `pur_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const receiptPath = `users/${profile.uid}/purchases/${purchaseId}`;

  const gemCost = product.gemPrice ?? 0;
  if (gemCost > 0 && profile.gems < gemCost) {
    throw new Error('موجودی الماس کافی نیست.');
  }

  const nextGems = Math.min(50000, Math.max(0, profile.gems - gemCost + product.gemsGranted));
  const nextOwned =
    product.kind === 'cosmetic' || product.kind === 'bundle'
      ? Array.from(new Set([...profile.ownedPackIds, product.id])).slice(0, 20)
      : [...profile.ownedPackIds];
  const nextVip = profile.isVip || Boolean(product.grantsVip);
  const nextTheme: BorderThemeId = product.borderTheme ?? profile.activeBorderTheme;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', profile.uid), {
      gems: nextGems,
      isVip: nextVip,
      ownedPackIds: nextOwned,
      activeBorderTheme: nextTheme,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', profile.uid, 'purchases', purchaseId), {
      uid: profile.uid,
      productId: product.id,
      productTitle: product.title.slice(0, 80),
      kind: product.kind,
      priceLabel: product.priceLabel.slice(0, 40),
      gemsGranted: product.gemsGranted,
      mode: 'sandbox',
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ...profile,
      gems: nextGems,
      isVip: nextVip,
      ownedPackIds: nextOwned,
      activeBorderTheme: nextTheme,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} + ${receiptPath}`);
  }
}

export async function listUserPurchases(uid: string): Promise<PurchaseReceipt[]> {
  const path = `users/${uid}/purchases`;
  try {
    const q = query(
      collection(db, 'users', uid, 'purchases'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid),
        productId: String(data.productId),
        productTitle: String(data.productTitle),
        kind: data.kind as StoreProduct['kind'],
        priceLabel: String(data.priceLabel),
        gemsGranted: Number(data.gemsGranted ?? 0),
        mode: data.mode === 'admin_manual' ? 'admin_manual' : 'sandbox',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeOnlineRooms(
  onRooms: (rooms: OnlineRoom[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'online_rooms';
  const q = query(
    collection(db, path),
    where('status', 'in', ['waiting', 'active']),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rooms: OnlineRoom[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code),
          title: String(data.title),
          serverRegion: data.serverRegion as ServerRegion,
          scenario: data.scenario as ScenarioId,
          status: data.status as OnlineRoom['status'],
          hostUid: String(data.hostUid),
          maxPlayers: Number(data.maxPlayers ?? 4),
          turn: Number(data.turn ?? 1),
          activeSeatIndex: Number(data.activeSeatIndex ?? 0),
          playerUids: Array.isArray(data.playerUids) ? data.playerUids.map(String) : [],
          lastActionSummary: String(data.lastActionSummary ?? ''),
          winnerUid: String(data.winnerUid ?? ''),
        };
      });
      onRooms(rooms);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createOnlineRoom(
  profile: UserProfile,
  opts: {
    title: string;
    serverRegion: ServerRegion;
    scenario: ScenarioId;
    maxPlayers: number;
    countryId: string;
  }
): Promise<OnlineRoom> {
  const roomId = `rm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const code = makeRoomCode();
  const safeTitle = opts.title.trim().slice(0, 50) || `سرور ${code}`;

  const roomDoc = {
    code,
    title: safeTitle,
    serverRegion: opts.serverRegion,
    scenario: opts.scenario,
    status: 'waiting' as const,
    hostUid: profile.uid,
    maxPlayers: Math.min(4, Math.max(2, opts.maxPlayers)),
    turn: 1,
    activeSeatIndex: 0,
    playerUids: [profile.uid],
    lastActionSummary: `${profile.displayName} اتاق را ایجاد کرد. منتظر بازیکنان...`.slice(0, 200),
    winnerUid: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const seatDoc = {
    uid: profile.uid,
    roomId,
    displayName: cleanDisplayName(profile.displayName),
    countryId: opts.countryId,
    seatIndex: 0,
    isHost: true,
    isVip: profile.isVip,
    ready: true,
    joinedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'online_rooms', roomId), roomDoc);
    batch.set(doc(db, 'online_rooms', roomId, 'seats', profile.uid), seatDoc);
    await batch.commit();

    return {
      id: roomId,
      code,
      title: safeTitle,
      serverRegion: opts.serverRegion,
      scenario: opts.scenario,
      status: 'waiting',
      hostUid: profile.uid,
      maxPlayers: roomDoc.maxPlayers,
      turn: 1,
      activeSeatIndex: 0,
      playerUids: [profile.uid],
      lastActionSummary: roomDoc.lastActionSummary,
      winnerUid: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `online_rooms/${roomId}`);
  }
}

export async function joinOnlineRoom(
  profile: UserProfile,
  room: OnlineRoom,
  countryId: string
): Promise<void> {
  if (room.playerUids.includes(profile.uid)) return;
  if (room.status !== 'waiting') throw new Error('این سرور قبلاً شروع شده است.');
  if (room.playerUids.length >= room.maxPlayers) throw new Error('ظرفیت این اتاق تکمیل است.');

  const path = `online_rooms/${room.id}`;
  const seatIndex = room.playerUids.length;
  const nextPlayers = [...room.playerUids, profile.uid];

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'online_rooms', room.id), {
      playerUids: nextPlayers,
      lastActionSummary: `${profile.displayName} وارد اتاق شد.`.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'online_rooms', room.id, 'seats', profile.uid), {
      uid: profile.uid,
      roomId: room.id,
      displayName: cleanDisplayName(profile.displayName),
      countryId,
      seatIndex,
      isHost: false,
      isVip: profile.isVip,
      ready: true,
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSeatCountry(
  roomId: string,
  uid: string,
  countryId: string,
  displayName: string
): Promise<void> {
  const path = `online_rooms/${roomId}/seats/${uid}`;
  try {
    await updateDoc(doc(db, 'online_rooms', roomId, 'seats', uid), {
      countryId,
      displayName: cleanDisplayName(displayName),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function startOnlineMatch(roomId: string): Promise<void> {
  const path = `online_rooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'online_rooms', roomId), {
      status: 'active',
      lastActionSummary: 'نبرد آنلاین آغاز شد! نوبت فرمانده اول.',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeRoomSeats(
  roomId: string,
  onSeats: (seats: RoomSeat[]) => void
): Unsubscribe {
  const path = `online_rooms/${roomId}/seats`;
  const q = query(collection(db, 'online_rooms', roomId, 'seats'), where('roomId', '==', roomId), limit(10));
  return onSnapshot(
    q,
    (snap) => {
      const seats = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid),
            roomId: String(data.roomId),
            displayName: String(data.displayName),
            countryId: String(data.countryId),
            seatIndex: Number(data.seatIndex ?? 0),
            isHost: Boolean(data.isHost),
            isVip: Boolean(data.isVip),
            ready: Boolean(data.ready),
          };
        })
        .sort((a, b) => a.seatIndex - b.seatIndex);
      onSeats(seats);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeRoomDetail(
  roomId: string,
  onRoom: (room: OnlineRoom | null) => void
): Unsubscribe {
  const path = `online_rooms/${roomId}`;
  return onSnapshot(
    doc(db, 'online_rooms', roomId),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      const data = snap.data();
      onRoom({
        id: snap.id,
        code: String(data.code),
        title: String(data.title),
        serverRegion: data.serverRegion as ServerRegion,
        scenario: data.scenario as ScenarioId,
        status: data.status as OnlineRoom['status'],
        hostUid: String(data.hostUid),
        maxPlayers: Number(data.maxPlayers ?? 4),
        turn: Number(data.turn ?? 1),
        activeSeatIndex: Number(data.activeSeatIndex ?? 0),
        playerUids: Array.isArray(data.playerUids) ? data.playerUids.map(String) : [],
        lastActionSummary: String(data.lastActionSummary ?? ''),
        winnerUid: String(data.winnerUid ?? ''),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeRoomActions(
  roomId: string,
  onActions: (actions: RoomAction[]) => void
): Unsubscribe {
  const path = `online_rooms/${roomId}/actions`;
  const q = query(
    collection(db, 'online_rooms', roomId, 'actions'),
    where('roomId', '==', roomId),
    orderBy('createdAt', 'asc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const actions: RoomAction[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          roomId: String(data.roomId),
          actorUid: String(data.actorUid),
          actorName: String(data.actorName),
          actorCountryId: String(data.actorCountryId),
          turn: Number(data.turn ?? 1),
          type: data.type as RoomActionType,
          provinceId: String(data.provinceId ?? ''),
          targetProvinceId: String(data.targetProvinceId ?? ''),
          detail: String(data.detail ?? ''),
          summary: String(data.summary ?? ''),
        };
      });
      onActions(actions);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function pushRoomAction(
  room: OnlineRoom,
  actor: { uid: string; displayName: string; countryId: string },
  payload: {
    type: RoomActionType;
    provinceId?: string;
    targetProvinceId?: string;
    detail?: string;
    summary: string;
    advanceTurn?: boolean;
    seatCount?: number;
  }
): Promise<void> {
  const actionId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `online_rooms/${room.id}/actions/${actionId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'online_rooms', room.id, 'actions', actionId), {
      roomId: room.id,
      actorUid: actor.uid,
      actorName: cleanDisplayName(actor.displayName),
      actorCountryId: actor.countryId,
      turn: room.turn,
      type: payload.type,
      provinceId: (payload.provinceId ?? '').slice(0, 64),
      targetProvinceId: (payload.targetProvinceId ?? '').slice(0, 64),
      detail: (payload.detail ?? '').slice(0, 80),
      summary: payload.summary.slice(0, 200),
      createdAt: serverTimestamp(),
    });

    if (payload.advanceTurn) {
      const count = Math.max(1, payload.seatCount ?? room.playerUids.length);
      const nextSeat = (room.activeSeatIndex + 1) % count;
      const nextTurn = nextSeat === 0 ? room.turn + 1 : room.turn;
      batch.update(doc(db, 'online_rooms', room.id), {
        turn: nextTurn,
        activeSeatIndex: nextSeat,
        lastActionSummary: payload.summary.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    } else if (payload.type !== 'chat') {
      batch.update(doc(db, 'online_rooms', room.id), {
        turn: room.turn,
        activeSeatIndex: room.activeSeatIndex,
        lastActionSummary: payload.summary.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
