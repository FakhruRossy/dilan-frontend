<script lang="ts">
  import { onMount } from "svelte";
  import { MAX_SCHEDULES } from "../limits";
  import type {
    ActionResult,
    MedicineFormData,
  } from "../models/MedicineForm";

  /** Judul & tombol, mis. "Add New Medicine" / "Edit Medicine". */
  export let title: string;
  export let submitLabel: string;
  /** Nilai awal form (dibaca sekali saat modal dibuka). */
  export let initial: MedicineFormData;
  /** Dipanggil saat Submit. Kembalikan null jika sukses, atau pesan error. */
  export let onSubmit: (data: MedicineFormData) => Promise<ActionResult>;
  export let onClose: () => void;

  let formData: MedicineFormData = {
    ...initial,
    times: initial.times.length > 0 ? [...initial.times] : [""],
  };
  let nameInput: HTMLInputElement;
  let busy = false;
  let error = "";

  $: atScheduleLimit = formData.times.length >= MAX_SCHEDULES;

  onMount(() => nameInput?.focus());

  function addTimeField() {
    if (atScheduleLimit) return;
    formData.times = [...formData.times, ""];
  }

  function removeTimeField(index: number) {
    formData.times = formData.times.filter((_, i) => i !== index);
  }

  function close() {
    if (!busy) onClose();
  }

  async function handleSubmit() {
    if (busy) return;

    const name = formData.name.trim();
    const times = [
      ...new Set(formData.times.map((t) => (t ?? "").trim()).filter(Boolean)),
    ].sort();
    const qty = Math.max(1, Math.floor(Number(formData.qty) || 1));

    if (!name) {
      error = "Nama obat wajib diisi.";
      return;
    }
    if (times.length === 0) {
      error = "Isi minimal 1 jam jadwal.";
      return;
    }
    if (times.length > MAX_SCHEDULES) {
      error = `Satu obat maksimal ${MAX_SCHEDULES} jadwal.`;
      return;
    }

    busy = true;
    error = "";
    const result = await onSubmit({
      ...formData,
      name,
      qty,
      category: formData.category.trim(),
      times,
    });
    busy = false;

    if (result) {
      error = result; // modal tetap terbuka supaya isian tidak hilang
    } else {
      onClose();
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") close();
  }
</script>

<svelte:window on:keydown={handleKeydown} />

<div
  class="fixed inset-0 z-501 flex items-center justify-center bg-black/50 p-4"
  role="dialog"
  aria-modal="true"
  tabindex="-1"
  on:click|self={close}
  on:keydown={handleKeydown}
>
  <div
    class="relative w-full max-w-md bg-white rounded-lg shadow dark:bg-gray-700 flex flex-col max-h-[90vh]"
  >
    <div
      class="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-600 flex-shrink-0"
    >
      <h3 class="text-lg font-semibold text-gray-900 dark:text-white">
        {title}
      </h3>
      <button
        on:click={close}
        class="text-gray-400 bg-transparent hover:bg-gray-200 hover:text-gray-900 rounded-lg text-sm w-8 h-8 ms-auto inline-flex justify-center items-center dark:hover:bg-gray-600 dark:hover:text-white"
        type="button"
      >
        <svg
          class="w-3 h-3"
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 14 14"
        >
          <path
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="m1 1 6 6m0 0 6 6M7 7l6-6M7 7l-6 6"
          />
        </svg>
        <span class="sr-only">Close modal</span>
      </button>
    </div>

    <form class="p-4 overflow-y-auto" on:submit|preventDefault={handleSubmit}>
      <div class="grid gap-4 grid-cols-2">
        <div class="col-span-2">
          <label
            for="name"
            class="block mb-2 text-sm font-medium text-gray-900 dark:text-white"
            >Name</label
          >
          <input
            type="text"
            id="name"
            bind:this={nameInput}
            bind:value={formData.name}
            class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
            placeholder="e.g., Paracetamol"
            required
          />
        </div>

        <div>
          <label
            for="qty"
            class="block mb-2 text-sm font-medium text-gray-900 dark:text-white"
            >Qty</label
          >
          <input
            type="number"
            id="qty"
            bind:value={formData.qty}
            class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
            min="1"
          />
        </div>

        <div>
          <label
            for="category"
            class="block mb-2 text-sm font-medium text-gray-900 dark:text-white"
            >Category</label
          >
          <input
            type="text"
            id="category"
            bind:value={formData.category}
            class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
            placeholder="e.g., Tablet, Miligram, etc."
          />
        </div>

        <div class="col-span-2">
          <label
            for="time-0"
            class="block mb-2 text-sm font-medium text-gray-900 dark:text-white"
            >Times ({formData.times.length}/{MAX_SCHEDULES})</label
          >
          {#each formData.times as _, i (i)}
            <div class="flex items-center gap-2 mb-2">
              <input
                type="time"
                id={"time-" + i}
                bind:value={formData.times[i]}
                class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 dark:bg-gray-600 dark:border-gray-500 dark:text-white"
                required
              />
              {#if formData.times.length > 1}
                <button
                  type="button"
                  class="p-2 bg-red-600 hover:bg-red-700 text-white rounded-lg"
                  on:click={() => removeTimeField(i)}
                  aria-label="Remove time at index {i}"
                >
                  <svg
                    class="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    ><path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    ></path></svg
                  >
                </button>
              {/if}
            </div>
          {/each}
          <button
            type="button"
            disabled={atScheduleLimit}
            class="w-full text-blue-700 hover:text-white border border-blue-700 hover:bg-blue-800 focus:ring-4 focus:outline-none focus:ring-blue-300 font-medium rounded-lg text-sm px-5 py-2.5 text-center dark:border-blue-500 dark:text-blue-500 dark:hover:text-white dark:hover:bg-blue-600 dark:focus:ring-blue-800 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-blue-700 dark:disabled:hover:text-blue-500"
            on:click={addTimeField}
          >
            + Add Time
          </button>
          {#if atScheduleLimit}
            <p class="mt-1 text-xs text-amber-600 dark:text-amber-400">
              Batas {MAX_SCHEDULES} jadwal per obat tercapai.
            </p>
          {/if}
        </div>
      </div>

      {#if error}
        <div
          role="alert"
          class="mt-4 rounded-lg bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      {/if}

      <div class="pt-4 mt-4 border-t border-gray-200 dark:border-gray-600">
        <button
          type="submit"
          disabled={busy}
          class="text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:outline-none focus:ring-blue-300 font-medium rounded-lg text-sm px-5 py-2.5 w-full disabled:opacity-60 disabled:cursor-wait"
        >
          {busy ? "Menyimpan..." : submitLabel}
        </button>
      </div>
    </form>
  </div>
</div>
