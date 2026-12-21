import type { NodeProperty } from "./models/NodeProperty";
import type { MedicineProperty } from "./models/MedicineProperty";

/** Device pushes node_prop about every 20 s; silent for longer than this = offline. */
export const NODE_STALE_MS = 2 * 60 * 1000;

export type SyncKind = "synced" | "pending" | "offline" | "never";

export interface SyncInfo {
  kind: SyncKind;
  label: string;
  detail: string;
  badgeClass: string;
}

const BADGE: Record<SyncKind, string> = {
  synced:
    "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  pending:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  offline: "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
  never: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
};

export function formatAgo(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s} detik lalu`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return `${Math.floor(h / 24)} hari lalu`;
}

/** Time of the device's last successful medicine sync = row time minus reported age. */
export function lastSyncAt(node: NodeProperty | undefined | null): Date | null {
  if (!node?.updated_at) return null;
  const age = node.med_sync_age_s;
  if (age === null || age === undefined || age < 0) return null;
  return new Date(new Date(node.updated_at).getTime() - age * 1000);
}

/**
 * Newest change the device has to pick up for this medicine: the medicine itself, or one of
 * its schedules that is still "not taken". Schedules marked taken are ignored because the
 * device itself sets that flag (it would otherwise look like an unsynced change).
 */
export function lastChangeAt(medicine: MedicineProperty): Date | null {
  let newest = 0;
  const t = (d: Date | string | undefined | null) =>
    d ? new Date(d).getTime() : 0;
  newest = t(medicine.updated_at);
  for (const st of medicine.medicine_status ?? []) {
    if (!st.is_taken) newest = Math.max(newest, t(st.updated_at));
  }
  return newest > 0 ? new Date(newest) : null;
}

export function getSyncState(
  node: NodeProperty | undefined | null,
  medicine: MedicineProperty,
  now: Date
): SyncInfo {
  const mk = (kind: SyncKind, label: string, detail: string): SyncInfo => ({
    kind,
    label,
    detail,
    badgeClass: BADGE[kind],
  });

  if (!node?.updated_at) {
    return mk("offline", "Alat offline", "Status sinkron tidak dapat dipastikan");
  }
  if (now.getTime() - new Date(node.updated_at).getTime() > NODE_STALE_MS) {
    return mk("offline", "Alat offline", "Status sinkron tidak dapat dipastikan");
  }

  const synced = lastSyncAt(node);
  if (!synced) {
    return mk("never", "Belum sinkron", "Alat belum sinkron sejak menyala");
  }

  const changed = lastChangeAt(medicine);
  if (changed && changed.getTime() > synced.getTime()) {
    return mk("pending", "Belum sinkron", "Ada perubahan baru, menunggu alat");
  }
  return mk(
    "synced",
    "Tersinkron",
    `Sinkron terakhir ${formatAgo(now.getTime() - synced.getTime())}`
  );
}
