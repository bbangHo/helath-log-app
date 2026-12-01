/**
 * 비회원(게스트) 모드의 브라우저 임시 저장소.
 *
 * - 로그인 없이도 앱을 그대로 쓸 수 있도록, 서버(Supabase) 테이블과 같은 모양의 행을
 *   localStorage 한 곳(health_log_guest_v1)에 모아 둔다.
 * - 회원가입/로그인하면 이 데이터를 서버 DB 로 옮기고(마이그레이션) 저장소를 비운다.
 * - 화면은 useSyncExternalStore 로 구독해, 쓰기가 일어나면 즉시 다시 그린다.
 */

export const GUEST_STORAGE_KEY = "health_log_guest_v1";
/** 게스트 행의 user_id 자리표시자 (DB 로 옮길 때 실제 user_id 로 바뀐다) */
export const GUEST_USER_ID = "guest-local";

export const GUEST_TABLES = [
  "health_profile",
  "nutrition_target",
  "health_policy",
  "meal_log",
  "intake_plan",
  "water_log",
  "weight_log",
  "condition_log",
  "workout_session",
  "workout_set",
  "supplement",
  "supplement_log",
  "program",
  "program_workout",
  "program_exercise",
  "program_meal_rule",
] as const;

export type GuestTable = (typeof GUEST_TABLES)[number];

/** DB 행과 같은 모양의 평범한 객체. 값 타입은 각 테이블 타입으로 읽을 때 캐스팅한다. */
export type GuestRow = Record<string, any>;

export type GuestState = {
  v: 1;
  createdAt: string;
  updatedAt: string;
  tables: Record<GuestTable, GuestRow[]>;
};

export function emptyGuestState(): GuestState {
  const tables = {} as Record<GuestTable, GuestRow[]>;
  for (const name of GUEST_TABLES) tables[name] = [];
  const now = new Date().toISOString();
  return { v: 1, createdAt: now, updatedAt: now, tables };
}

function normalize(raw: unknown): GuestState {
  const base = emptyGuestState();
  if (!raw || typeof raw !== "object") return base;
  const source = raw as Partial<GuestState>;
  const tables = (source.tables ?? {}) as Record<string, unknown>;
  for (const name of GUEST_TABLES) {
    const rows = tables[name];
    base.tables[name] = Array.isArray(rows) ? (rows as GuestRow[]) : [];
  }
  base.createdAt = typeof source.createdAt === "string" ? source.createdAt : base.createdAt;
  base.updatedAt = typeof source.updatedAt === "string" ? source.updatedAt : base.updatedAt;
  return base;
}

let cache: GuestState | null = null;
let version = 0;
const listeners = new Set<() => void>();

function isBrowser() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

/** 현재 게스트 상태(사본을 만들지 않고 그대로 준다 — 수정은 updateGuest 로만). */
export function readGuest(): GuestState {
  if (!isBrowser()) return emptyGuestState();
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    cache = raw ? normalize(JSON.parse(raw)) : emptyGuestState();
  } catch {
    cache = emptyGuestState();
  }
  return cache;
}

function persist(state: GuestState) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 저장 공간이 가득 찬 경우에도 화면은 계속 동작하게 둔다.
  }
}

function emit() {
  version += 1;
  for (const listener of listeners) listener();
}

/** 게스트 상태를 바꾸고 저장한다. 변경이 없어도 한 번 다시 그린다. */
export function updateGuest(mutate: (state: GuestState) => void): GuestState {
  indexCache = null;
  const state = readGuest();
  mutate(state);
  state.updatedAt = new Date().toISOString();
  persist(state);
  emit();
  return state;
}

export function replaceGuest(next: GuestState) {
  indexCache = null;
  cache = normalize(next);
  persist(cache);
  emit();
}

export function clearGuest() {
  indexCache = null;
  cache = emptyGuestState();
  if (isBrowser()) {
    try {
      window.localStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // 무시
    }
  }
  emit();
}

export function subscribeGuest(listener: () => void): () => void {
  listeners.add(listener);
  // 다른 탭에서 기록이 바뀌면 이 탭도 따라간다.
  if (isBrowser()) {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== GUEST_STORAGE_KEY) return;
      cache = null;
      indexCache = null;
      emit();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => listeners.delete(listener);
}

export function guestVersion(): number {
  return version;
}

export function guestServerVersion(): number {
  return 0;
}

/** 게스트 상태가 실제로 읽힌 뒤인지(서버 렌더 단계인지) 구분한다. */
export function guestLoaded(): boolean {
  return isBrowser();
}

// ---- 조회 도우미 ------------------------------------------------------------

export function guestRows<T>(state: GuestState, table: GuestTable): T[] {
  return (state.tables[table] ?? []) as unknown as T[];
}

/**
 * 테이블별 인덱스를 만들어 두고, 같은 상태에서 반복 조회할 때 다시 훑지 않게 한다.
 * 상태가 바뀌면 updateGuest/replaceGuest/clearGuest 가 null 로 되돌린다.
 */
let indexCache: Map<string, unknown> | null = null;

export function cachedIndex<K>(key: string, build: () => K): K {
  if (!indexCache) indexCache = new Map();
  if (indexCache.has(key)) return indexCache.get(key) as K;
  const value = build();
  indexCache.set(key, value);
  return value;
}

/** 기록이 하나라도 있는지 (이관할 것이 있는지) */
export function guestRecordCount(state: GuestState = readGuest()): number {
  return GUEST_TABLES.reduce((acc, name) => acc + (state.tables[name]?.length ?? 0), 0);
}

export function hasGuestData(state: GuestState = readGuest()): boolean {
  return guestRecordCount(state) > 0;
}
