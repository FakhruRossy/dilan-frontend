export interface NodeProperty {
  id: string | null;
  latitude: number;
  longitude: number;
  battery: number;
  esp_owner: string;
  /** Nama alat dari esp_client.name (diisi saat dimuat; null = belum diberi nama). */
  esp_name?: string | null;
  is_medicine_taken: boolean;
  /** Seconds since the device last synced medicines (measured when the row was sent). null = not synced since boot. */
  med_sync_age_s: number | null;
  updated_at: Date;
}
