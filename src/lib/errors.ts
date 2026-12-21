import { MAX_MEDICINES, MAX_SCHEDULES } from "./limits";

interface PgError {
  message?: string;
  details?: string | null;
  hint?: string | null;
  code?: string;
}

/** Kode di kolom `details` yang dikirim RPC (batch4_supabase.sql). */
const BY_CODE: Record<string, string> = {
  medicine_limit: `Batas ${MAX_MEDICINES} obat per alat sudah tercapai. Hapus salah satu obat dulu.`,
  schedule_limit: `Satu obat maksimal ${MAX_SCHEDULES} jadwal.`,
  schedule_required: "Isi minimal 1 jam jadwal.",
  invalid_time: "Ada jam yang tidak valid. Gunakan format JJ:MM.",
  name_required: "Nama obat wajib diisi.",
  invalid_qty: "Jumlah (qty) harus 1 atau lebih.",
  device_not_found: "Alat tidak ditemukan.",
  medicine_not_found: "Obat tidak ditemukan (mungkin sudah dihapus).",
};

/** Ubah error Supabase / jaringan menjadi pesan yang mudah dipahami. */
export function friendlyError(err: unknown): string {
  if (!err) return "Terjadi kesalahan yang tidak diketahui.";

  const e = err as PgError;
  const detail = (e.details ?? "").trim();
  if (detail && BY_CODE[detail]) return BY_CODE[detail];

  const text = `${e.message ?? ""} ${detail} ${e.hint ?? ""}`.toLowerCase();

  // Pesan trigger batas dari batch 1 (jika RPC tidak dipakai / dilewati).
  const mentionsLimit = /(maks|max|batas|limit|lebih dari|melebihi|exceed|empat|delapan|\b4\b|\b8\b)/.test(
    text
  );
  if (mentionsLimit) {
    if (/(dosis|jadwal|schedule|medicine_status|dose)/.test(text)) {
      return BY_CODE.schedule_limit;
    }
    if (/(obat|medicine)/.test(text)) {
      return BY_CODE.medicine_limit;
    }
  }

  if (e.code === "42501" || text.includes("row-level security")) {
    return "Tidak punya izin untuk aksi ini (cek kebijakan RLS di Supabase).";
  }
  if (e.code === "23503") {
    return "Data masih dipakai data lain, tidak bisa dihapus.";
  }
  if (
    e.code === "PGRST202" ||
    text.includes("could not find the function")
  ) {
    return "Fungsi database belum terpasang. Jalankan batch4_supabase.sql di Supabase.";
  }
  if (
    err instanceof TypeError ||
    text.includes("failed to fetch") ||
    text.includes("networkerror") ||
    text.includes("load failed")
  ) {
    return "Tidak bisa terhubung ke server. Periksa koneksi internet.";
  }

  return e.message ? `Gagal: ${e.message}` : "Terjadi kesalahan yang tidak diketahui.";
}
