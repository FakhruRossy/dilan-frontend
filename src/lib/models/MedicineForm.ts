/** Data form tambah / edit obat. `times` berformat "HH:MM". */
export interface MedicineFormData {
  name: string;
  qty: number;
  category: string;
  description: string;
  times: string[];
}

/** Hasil aksi ke server: null = berhasil, string = pesan error siap tampil. */
export type ActionResult = string | null;
