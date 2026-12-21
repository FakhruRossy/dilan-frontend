import { createClient } from "@supabase/supabase-js";
import { friendlyError } from "../lib/errors";
import type {
  ActionResult,
  MedicineFormData,
} from "../lib/models/MedicineForm";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL!;
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export function subscribeToTable(
  table: string,
  callback: (payload: any) => void
) {
  return supabase
    .channel(`${table}_changes`)
    .on("postgres_changes", { event: "*", schema: "public", table }, callback)
    .subscribe();
}

export async function initNodeData() {
  const { data: listESP } = await supabase
    .from("esp_client")
    .select("id, name")
    .eq("user_owner", "8fe5ae0f-6d92-4c8d-88a7-f86cb205aef5");
  const espOwners = (listESP ?? []).map((e) => e.id).filter(Boolean);
  const espNames = new Map<string, string | null>(
    (listESP ?? []).map((e) => [e.id as string, (e.name as string | null) ?? null])
  );
  const { data: NodeData } = await supabase
    .from("node_prop")
    .select()
    .in("esp_owner", espOwners);
  const nodeData = (NodeData ?? []).map((item) => ({
    ...item,
    esp_name: espNames.get(item.esp_owner) ?? null,
    created_at: item.created_at ? new Date(item.created_at) : null,
    updated_at: item.updated_at ? new Date(item.updated_at) : null,
  }));
  return nodeData;
}

export async function initMedicineData(esp_owner: string) {
  const { data: MedicineData } = await supabase
    .from("medicine_prop")
    .select()
    .eq("esp_owner", esp_owner);

  const medicineIds = (MedicineData ?? []).map((item) => item.id);

  const { data: MedicineStatus } = await supabase
    .from("medicine_status")
    .select()
    .in("medicine_id", medicineIds);

  const medicineData = (MedicineData ?? []).map((item) => ({
    ...item,
    medicine_status: (MedicineStatus ?? [])
      .filter((status) => status.medicine_id === item.id)
      .map((status) => ({
        ...status,
        alarm_time:
          typeof status.alarm_time === "string"
            ? status.alarm_time.replace(/\s*\+\d{2}$/, "")
            : status.alarm_time,
      })),
    updated_at: item.updated_at ? new Date(item.updated_at) : undefined,
  }));

  return medicineData;
}

/** Tambah obat + semua jadwalnya dalam satu transaksi (RPC create_medicine). */
export async function createMedicine(
  espOwner: string,
  input: MedicineFormData
): Promise<ActionResult> {
  try {
    const { error } = await supabase.rpc("create_medicine", {
      p_name: input.name,
      p_category: input.category,
      p_description: input.description,
      p_qty: input.qty,
      p_esp_owner: espOwner,
      p_times: input.times,
    });
    return error ? friendlyError(error) : null;
  } catch (e) {
    return friendlyError(e);
  }
}

/** Edit obat + sinkron jadwal dalam satu transaksi (RPC update_medicine). */
export async function updateMedicine(
  medicineId: string,
  input: MedicineFormData
): Promise<ActionResult> {
  try {
    const { error } = await supabase.rpc("update_medicine", {
      p_id: medicineId,
      p_name: input.name,
      p_category: input.category,
      p_description: input.description,
      p_qty: input.qty,
      p_times: input.times,
    });
    return error ? friendlyError(error) : null;
  } catch (e) {
    return friendlyError(e);
  }
}

/**
 * Hapus obat. Jadwalnya ikut terhapus otomatis (FK ON DELETE CASCADE),
 * jadi cukup satu langkah dan tidak bisa terhapus sebagian.
 */
export async function deleteMedicineCascade(
  medicineId: string
): Promise<ActionResult> {
  try {
    // .select() supaya kelihatan kalau tidak ada baris yang terhapus (mis. diblokir RLS).
    const { data, error } = await supabase
      .from("medicine_prop")
      .delete()
      .eq("id", medicineId)
      .select("id");
    if (error) return friendlyError(error);
    if (!data || data.length === 0) {
      return "Obat tidak terhapus. Mungkin sudah dihapus atau tidak ada izin (RLS).";
    }
    return null;
  } catch (e) {
    return friendlyError(e);
  }
}

export default supabase;
