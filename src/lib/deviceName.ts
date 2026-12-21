import type { NodeProperty } from "./models/NodeProperty";

/** Nama alat untuk ditampilkan: esp_client.name, atau "Alat xxxxxxxx" bila belum diberi nama. */
export function deviceLabel(
  node: Pick<NodeProperty, "esp_name" | "esp_owner"> | undefined | null
): string {
  const name = node?.esp_name?.trim();
  if (name) return name;
  const id = node?.esp_owner;
  return id ? `Alat ${id.slice(0, 8)}` : "Alat tidak dikenal";
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
