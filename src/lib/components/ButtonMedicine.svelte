<script lang="ts">
  import { MAX_MEDICINES } from "../limits";
  import type {
    ActionResult,
    MedicineFormData,
  } from "../models/MedicineForm";
  import MedicineFormModal from "./MedicineFormModal.svelte";

  /** Jumlah obat yang sudah ada di alat terpilih. */
  export let count = 0;
  /** Kembalikan null jika sukses, atau pesan error. */
  export let onAdd: (data: MedicineFormData) => Promise<ActionResult>;

  let showModal = false;

  $: full = count >= MAX_MEDICINES;

  const initial: MedicineFormData = {
    name: "",
    qty: 1,
    category: "tablet",
    description: "",
    times: ["08:00"],
  };
</script>

<button
  on:click={() => (showModal = true)}
  disabled={full}
  class="rounded-xl shadow-md bg-white dark:bg-gray-800 dark:text-white transition-colors duration-300 flex w-full h-12 items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
  type="button"
>
  <svg
    class="w-6 h-6 mr-2"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
  >
    <rect x="3" y="8" width="18" height="13" rx="2" />
    <path d="M8 8V5a4 4 0 1 1 8 0v3" />
    <line x1="12" y1="12" x2="12" y2="17" />
    <line x1="9" y1="14.5" x2="15" y2="14.5" />
  </svg>
  Add Medicine ({count}/{MAX_MEDICINES})
</button>
{#if full}
  <p class="mt-1 text-center text-xs text-amber-600 dark:text-amber-400">
    Batas {MAX_MEDICINES} obat per alat tercapai. Hapus salah satu obat untuk
    menambah yang baru.
  </p>
{/if}

{#if showModal}
  <MedicineFormModal
    title="Add New Medicine"
    submitLabel="Add Medicine"
    {initial}
    onSubmit={onAdd}
    onClose={() => (showModal = false)}
  />
{/if}
