import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  type OnlineRoom,
  type PurchaseReceipt,
  type ServerRegion,
  type UserProfile,
} from './onlineService';
import { type BorderThemeId, type StoreProduct } from './storeCatalog';
import { type ScenarioId } from '../types/game';

export const ADMIN_EMAIL = 'almadad.mola.abalfazl@gmail.com';

export function isAdminAccount(
  email: string | null | undefined,
  emailVerified?: boolean | null
): boolean {
  return Boolean(
    email &&
      emailVerified &&
      email.trim().toLowerCase() === ADMIN_EMAIL
  );
}

export async function adminListUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        displayName: String(data.displayName ?? 'فرمانده'),
        gems: Number(data.gems ?? 0),
        isVip: Boolean(data.isVip),
        ownedPackIds: Array.isArray(data.ownedPackIds) ? data.ownedPackIds.map(String) : [],
        activeBorderTheme: (data.activeBorderTheme as BorderThemeId) || 'default',
        wins: Number(data.wins ?? 0),
        matchesPlayed: Number(data.matchesPlayed ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminListUserReceipts(uid: string): Promise<PurchaseReceipt[]> {
  const path = `users/${uid}/purchases`;
  try {
    const q = query(
      collection(db, 'users', uid, 'purchases'),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid ?? uid),
        productId: String(data.productId ?? 'manual_topup'),
        productTitle: String(data.productTitle ?? 'شارژ دستی مدیر'),
        kind: (data.kind as StoreProduct['kind']) || 'gem_pack',
        priceLabel: String(data.priceLabel ?? 'ثبت دستی'),
        gemsGranted: Number(data.gemsGranted ?? 0),
        mode: data.mode === 'admin_manual' ? 'admin_manual' : 'sandbox',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminAdjustUserBalance(
  target: UserProfile,
  opts: {
    gemDelta: number;
    setVip?: boolean;
    noteTitle: string;
    priceLabel: string;
  }
): Promise<UserProfile> {
  const userPath = `users/${target.uid}`;
  const purchaseId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const nextGems = Math.min(50000, Math.max(0, Math.round(target.gems + opts.gemDelta)));
  const nextVip = opts.setVip !== undefined ? opts.setVip : target.isVip;
  const gemsGranted = opts.gemDelta > 0 ? Math.min(50000, Math.round(opts.gemDelta)) : 0;
  const safeTitle = (opts.noteTitle.trim() || 'شارژ دستی سکه/الماس توسط مدیر').slice(0, 80);
  const safePrice = (opts.priceLabel.trim() || 'ثبت دستی مدیر').slice(0, 40);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', target.uid), {
      gems: nextGems,
      isVip: nextVip,
      ownedPackIds: target.ownedPackIds,
      activeBorderTheme: target.activeBorderTheme,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', target.uid, 'purchases', purchaseId), {
      uid: target.uid,
      productId: opts.gemDelta < 0 ? 'admin_deduct' : 'admin_manual_topup',
      productTitle: safeTitle,
      kind: 'gem_pack',
      priceLabel: safePrice,
      gemsGranted,
      mode: 'admin_manual',
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ...target,
      gems: nextGems,
      isVip: nextVip,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function adminListAllRooms(): Promise<OnlineRoom[]> {
  const path = 'online_rooms';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        code: String(data.code ?? ''),
        title: String(data.title ?? ''),
        serverRegion: (data.serverRegion as ServerRegion) || 'global',
        scenario: (data.scenario as ScenarioId) || 'modern',
        status: (data.status as OnlineRoom['status']) || 'waiting',
        hostUid: String(data.hostUid ?? ''),
        maxPlayers: Number(data.maxPlayers ?? 4),
        turn: Number(data.turn ?? 1),
        activeSeatIndex: Number(data.activeSeatIndex ?? 0),
        playerUids: Array.isArray(data.playerUids) ? data.playerUids.map(String) : [],
        lastActionSummary: String(data.lastActionSummary ?? ''),
        winnerUid: String(data.winnerUid ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminCloseRoom(roomId: string): Promise<void> {
  const path = `online_rooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'online_rooms', roomId), {
      status: 'finished',
      lastActionSummary: 'اتاق توسط مدیر بازی بسته شد.',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteRoom(roomId: string): Promise<void> {
  const path = `online_rooms/${roomId}`;
  try {
    await deleteDoc(doc(db, 'online_rooms', roomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
