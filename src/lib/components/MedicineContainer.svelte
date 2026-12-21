<script lang="ts">
  import type { MedicineProperty } from "../models/MedicineProperty";
  import type {
    ActionResult,
    MedicineFormData,
  } from "../models/MedicineForm";
  import MedicineFormModal from "./MedicineFormModal.svelte";
  import type { NodeProperty } from "../models/NodeProperty";
  import { getSyncState } from "../syncState";

  export let medicine: MedicineProperty | undefined;
  export let node: NodeProperty | undefined = undefined;
  export let now: Date = new Date();

  $: sync = medicine ? getSyncState(node, medicine, now) : undefined;
  /** Kembalikan null jika sukses, atau pesan error. */
  export let onEdit: (
    id: string,
    data: MedicineFormData
  ) => Promise<ActionResult> = async () => null;
  export let onDelete: (id: string) => Promise<ActionResult> = async () => null;

  let showMenu = false;
  let showDeleteModal = false;
  let deleting = false;
  let deleteError = "";
  let showEditModal = false;
  let editInitial: MedicineFormData | undefined;

  $: statuses = Array.isArray(medicine?.medicine_status)
    ? medicine.medicine_status
    : [];

  function handleEdit() {
    if (!medicine) return;
    showMenu = false;
    editInitial = {
      name: medicine.name ?? "",
      qty: medicine.qty ?? 1,
      category: medicine.category ?? "",
      description: medicine.description ?? "",
      // "08:00:00" -> "08:00" (input type="time" tanpa detik)
      times: statuses.map((s) => s.alarm_time.slice(0, 5)).sort(),
    };
    showEditModal = true;
  }

  function submitEdit(data: MedicineFormData): Promise<ActionResult> {
    if (!medicine?.id) return Promise.resolve("Obat tidak punya ID.");
    return onEdit(medicine.id, data);
  }

  function handleDelete() {
    showMenu = false;
    deleteError = "";
    showDeleteModal = true;
  }

  function closeDeleteModal() {
    if (!deleting) showDeleteModal = false;
  }

  async function confirmDelete() {
    if (!medicine?.id || deleting) return;
    deleting = true;
    deleteError = "";
    const err = await onDelete(medicine.id);
    deleting = false;
    if (err) {
      deleteError = err; // modal tetap terbuka supaya error terlihat
    } else {
      showDeleteModal = false;
    }
  }
</script>

{#if medicine}
  <div
    class="rounded-xl bg-white dark:bg-gray-800 shadow-md px-4 py-2
    flex flex-col
    relative transition-colors duration-300 mx-6"
  >
    <div class="flex justify-between items-start">
      <div class="min-w-0">
        <div class="font-semibold dark:text-white truncate">
          {medicine.qty}
          {medicine.category} | {medicine.name}
        </div>
        <div class="text-sm text-gray-700 dark:text-gray-300 mt-0.5 truncate">
          {medicine.description}
        </div>
        {#if sync}
          <div class="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <span class="rounded-full px-2 py-0.5 font-semibold {sync.badgeClass}">
              {sync.label}
            </span>
            <span class="text-gray-500 dark:text-gray-400">{sync.detail}</span>
          </div>
        {/if}
      </div>
      <div class="flex items-center gap-2 min-w-0 md:text-truncuate">
        <span
          class="text-green-700 dark:text-green-400 text-sm font-medium truncate max-w-[300px]"
        >
          {medicine.esp_owner}
        </span>
        <div class="relative">
          <button
            class="p-1 rounded-full bg-white dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-700"
            on:click={() => (showMenu = !showMenu)}
            aria-label="More options"
            type="button"
          >
            <!-- Three dot icon -->
            <svg class="w-5 h-5" fill="red" viewBox="0 0 20 20">
              <circle cx="4" cy="10" r="1.5" />
              <circle cx="10" cy="10" r="1.5" />
              <circle cx="16" cy="10" r="1.5" />
            </svg>
          </button>
          {#if showMenu}
            <div
              class="absolute right-0 mt-2 w-28 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow"
            >
              <button
                class="w-full text-left px-4 py-2 text-blue-600 dark:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                on:click={handleEdit}
                type="button"
              >
                Edit
              </button>
              <button
                class="w-full text-left px-4 py-2 text-red-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                on:click={handleDelete}
                type="button"
              >
                Delete
              </button>
            </div>
          {/if}
        </div>
      </div>
    </div>
    <div class="mt-2 flex gap-2 text-sm">
      {#each statuses as status, i}
        <span
          class={status.is_taken
            ? "text-green-600 dark:text-green-400"
            : "text-red-600 dark:text-red-400"}
        >
          {status.alarm_time}
        </span>
      {/each}
    </div>
  </div>

  {#if showEditModal && editInitial}
    <MedicineFormModal
      title="Edit Medicine"
      submitLabel="Save Changes"
      initial={editInitial}
      onSubmit={submitEdit}
      onClose={() => (showEditModal = false)}
    />
  {/if}

  {#if showDeleteModal}
    <div
      class="fixed inset-0 z-502 flex items-center justify-center bg-black/40"
    >
      <div
        class="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 w-full max-w-xs"
      >
        <div class="mb-4 text-center">
          <div
            class="text-lg font-semibold mb-2 text-gray-700 dark:text-gray-300"
          >
            Are you sure?
          </div>
          <div class="text-gray-700 dark:text-gray-300">
            Delete this medicine?
          </div>
        </div>
        {#if deleteError}
          <div
            role="alert"
            class="mb-4 rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300"
          >
            {deleteError}
          </div>
        {/if}
        <div class="flex justify-center gap-2">
          <button
            class="px-4 py-2 rounded bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200"
            on:click={closeDeleteModal}
            disabled={deleting}
            type="button"
          >
            Cancel
          </button>
          <button
            class="px-4 py-2 rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 disabled:cursor-wait"
            on:click={confirmDelete}
            disabled={deleting}
            type="button"
          >
            {deleting ? "Deleting..." : deleteError ? "Try again" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  {/if}
{:else}
  <div class="mx-6 p-4 text-center text-gray-500 dark:text-gray-400">
    No medicine data available.
  </div>
{/if}

<style>
  /* Optionally add z-index for the menu/modal if needed */
</style>
