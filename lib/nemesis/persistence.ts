/**
 * Saving the campaign.
 *
 * Two copies: the browser (always, instantly, scoped to the account id) and
 * the account's row in Supabase (through /api/nemesis/campaign, RLS decides).
 * If the network fails, or the table is not there yet, nothing is lost: the
 * local copy is the truth until a later sync succeeds. A campaign is never
 * reset automatically; only an explicit "new campaign" replaces it.
 */
import { isValidCampaign, mergeCampaigns, normalizeCampaign } from "./campaign";
import type { CampaignState } from "./types";

export type SaveStatus = "idle" | "saving" | "saved" | "local-only" | "offline" | "error";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type FetchLike = (input: string, init?: RequestInit) => Promise<Pick<Response, "ok" | "status" | "json">>;

export const STORAGE_PREFIX = "peakscore:nemesis:campaign:v1:";
const BACKUP_SUFFIX = ":backup";

export const campaignStorageKey = (userId: string) => STORAGE_PREFIX + userId;

export function loadLocal(storage: StorageLike | null, userId: string): CampaignState | null {
  if (!storage) return null;
  for (const key of [campaignStorageKey(userId), campaignStorageKey(userId) + BACKUP_SUFFIX]) {
    try {
      const raw = storage.getItem(key);
      if (!raw) continue;
      const parsed: unknown = JSON.parse(raw);
      if (isValidCampaign(parsed)) return normalizeCampaign(parsed);
    } catch {
      /* try the backup copy */
    }
  }
  return null;
}

export function saveLocal(storage: StorageLike | null, userId: string, state: CampaignState): boolean {
  if (!storage) return false;
  try {
    const key = campaignStorageKey(userId);
    const previous = storage.getItem(key);
    if (previous) storage.setItem(key + BACKUP_SUFFIX, previous); // one step of history against a torn write
    storage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearLocal(storage: StorageLike | null, userId: string) {
  try {
    storage?.removeItem(campaignStorageKey(userId));
    storage?.removeItem(campaignStorageKey(userId) + BACKUP_SUFFIX);
  } catch {
    /* ignore */
  }
}

type RemoteResult =
  | { ok: true; state: CampaignState | null }
  | { ok: false; reason: "no-table" | "unauthenticated" | "network" | "unavailable" };

export async function fetchRemote(fetchImpl: FetchLike): Promise<RemoteResult> {
  try {
    const response = await fetchImpl("/api/nemesis/campaign", { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" });
    if (response.status === 401) return { ok: false, reason: "unauthenticated" };
    if (response.status === 503) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      return { ok: false, reason: body.error === "NO_TABLE" ? "no-table" : "unavailable" };
    }
    if (!response.ok) return { ok: false, reason: "unavailable" };
    const body = (await response.json()) as { item: { data: unknown } | null };
    if (!body.item) return { ok: true, state: null };
    return { ok: true, state: isValidCampaign(body.item.data) ? normalizeCampaign(body.item.data) : null };
  } catch {
    return { ok: false, reason: "network" };
  }
}

export async function pushRemote(fetchImpl: FetchLike, state: CampaignState): Promise<RemoteResult> {
  try {
    const response = await fetchImpl("/api/nemesis/campaign", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seq: state.seq, data: state }),
    });
    if (response.status === 401) return { ok: false, reason: "unauthenticated" };
    if (response.status === 503) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      return { ok: false, reason: body.error === "NO_TABLE" ? "no-table" : "unavailable" };
    }
    if (!response.ok) return { ok: false, reason: "unavailable" };
    return { ok: true, state };
  } catch {
    return { ok: false, reason: "network" };
  }
}

export async function deleteRemote(fetchImpl: FetchLike): Promise<boolean> {
  try {
    const response = await fetchImpl("/api/nemesis/campaign", { method: "DELETE" });
    return response.ok;
  } catch {
    return false;
  }
}

type Listener = (status: SaveStatus, detail: { remote: "unknown" | "ok" | "no-table" | "offline" }) => void;

/**
 * Orchestrates both copies. `save` is cheap to call often: the local copy is
 * written at once and the remote one is coalesced, so only the newest state is
 * sent and a failed send is retried when the browser is back online.
 */
export class CampaignStore {
  private status: SaveStatus = "idle";
  private remote: "unknown" | "ok" | "no-table" | "offline" = "unknown";
  private pending: CampaignState | null = null;
  private inflight = false;
  private listeners = new Set<Listener>();
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(
    private readonly userId: string,
    private readonly storage: StorageLike | null,
    private readonly fetchImpl: FetchLike,
    private readonly debounceMs = 600,
  ) {}

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.status, { remote: this.remote });
    return () => this.listeners.delete(listener);
  }

  private set(status: SaveStatus) {
    this.status = status;
    for (const l of this.listeners) l(status, { remote: this.remote });
  }

  /** Reads both copies and keeps the one that has seen more. A newer local copy is pushed back up. */
  async load(): Promise<CampaignState | null> {
    const local = loadLocal(this.storage, this.userId);
    const remote = await fetchRemote(this.fetchImpl);
    if (!remote.ok) {
      this.remote = remote.reason === "no-table" ? "no-table" : "offline";
      this.set(remote.reason === "no-table" ? "local-only" : "offline");
      return local;
    }
    this.remote = "ok";
    const merged = mergeCampaigns(local, remote.state);
    if (merged) {
      saveLocal(this.storage, this.userId, merged);
      if (merged !== remote.state) this.queueRemote(merged);
    }
    this.set("saved");
    return merged;
  }

  save(state: CampaignState): void {
    const ok = saveLocal(this.storage, this.userId, state);
    if (!ok) this.set("error");
    this.queueRemote(state);
  }

  private queueRemote(state: CampaignState) {
    if (this.remote === "no-table") {
      this.set("local-only");
      return;
    }
    this.pending = state;
    this.set("saving");
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => void this.flush(), this.debounceMs);
  }

  async flush(): Promise<void> {
    if (this.disposed || this.inflight || !this.pending) return;
    const state = this.pending;
    this.inflight = true;
    this.pending = null;
    const result = await pushRemote(this.fetchImpl, state);
    this.inflight = false;
    if (result.ok) {
      this.remote = "ok";
      if (this.pending) void this.flush();
      else this.set("saved");
      return;
    }
    if (result.reason === "no-table") {
      this.remote = "no-table";
      this.set("local-only");
      return;
    }
    // network or server trouble: keep the newest state and try again later
    this.pending = this.pending ?? state;
    this.remote = "offline";
    this.set("offline");
    if (!this.disposed) this.retryTimer = setTimeout(() => void this.flush(), 15_000);
  }

  /** Back online: send what is waiting. */
  retryNow() {
    if (this.pending) void this.flush();
  }

  /** The student chose "new campaign" and confirmed: remove both copies. */
  async wipe(): Promise<void> {
    this.pending = null;
    clearLocal(this.storage, this.userId);
    await deleteRemote(this.fetchImpl);
    this.set("idle");
  }

  dispose() {
    this.disposed = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.listeners.clear();
  }
}
