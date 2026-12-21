<script lang="ts">
  import "./app.css";
  import ThemeMode from "./lib/components/ThemeMode.svelte";
  import NodeStatus from "./lib/components/NodeStatus.svelte";
  import type { NodeProperty } from "./lib/models/NodeProperty";
  import Map from "./lib/components/Map.svelte";
  import supabase, {
    createMedicineData,
    deleteMedicineCascade,
    initMedicineData,
    initNodeData,
    subscribeToTable,
  } from "./services/SupabaseClient";
  import { onMount } from "svelte";
  import type { MedicineProperty } from "./lib/models/MedicineProperty";
  import MedicineContainer from "./lib/components/MedicineContainer.svelte";
  import ButtonMedicine from "./lib/components/ButtonMedicine.svelte";
  import type { MedicineStatus } from "./lib/models/MedicineStatus";

  let nodeData: NodeProperty[] = [];
  let selectedNodeProperty: NodeProperty;
  let medicineData: MedicineProperty[] = [];

  // Ticks so "Online" and "sinkron X lalu" keep moving without new data.
  let now = new Date();

  onMount(() => {
    const timer = setInterval(() => (now = new Date()), 10000);
    (async () => {
      nodeData = await initNodeData();
      selectedNodeProperty = nodeData[0];
    })();
    return () => clearInterval(timer);
  });
  $: if (selectedNodeProperty) {
    initMedicineData(selectedNodeProperty.esp_owner).then((data) => {
      medicineData = data;
    });
  }

  // Medicine changes (add / delete / schedule / taken) refresh the list right away.
  // Needs Realtime enabled for these tables in Supabase; without it the list still
  // refreshes whenever node_prop updates (see the reactive block above).
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  function refreshMedicines() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      if (selectedNodeProperty) {
        initMedicineData(selectedNodeProperty.esp_owner).then((data) => {
          medicineData = data;
        });
      }
    }, 500);
  }
  subscribeToTable("medicine_prop", refreshMedicines);
  subscribeToTable("medicine_status", refreshMedicines);

  subscribeToTable("node_prop", (payload) => {
    nodeData = nodeData.map((e) =>
      e.id == payload.new.id ? { ...e, ...payload.new } : e
    );
  });
  $: if (nodeData) {
    selectedNodeProperty = nodeData.find(
      (e) => e.id == selectedNodeProperty.id
    )!;
  }

  function handleTrackerChange(event: CustomEvent<string>) {
    const newId = event.detail;
    const found = nodeData.find((t) => t.id === newId);
    if (found) {
      selectedNodeProperty = found;
    }
  }

  function handleSubmitMedicine(event: CustomEvent<any>) {
    const newMedicine = event.detail;
    const medicine_status: MedicineStatus = (newMedicine.times ?? []).map(
      (t: string) => ({
        id: undefined,
        medicine_id: "", // will be set by backend after insert
        alarm_time: t, // convert to number if needed: Number(t)
        is_taken: false, // or false if your DB expects boolean
        updated_at: undefined,
      })
    );

    const parsedMedicine: MedicineProperty = {
      ...newMedicine,
      medicine_status,
      esp_owner: selectedNodeProperty.esp_owner,
      id: undefined,
      updated_at: undefined,
    };
    createMedicineData(parsedMedicine);
  }

  function handleDeleteMedicine(event: CustomEvent<any>) {
    const uidMedicine = event.detail;
    deleteMedicineCascade(uidMedicine);
  }

  $: console.log("init nodeData: ", nodeData);
  $: console.log("init medicineData: ", medicineData);
  $: console.log("selectedNodeProperty changed:", selectedNodeProperty);
</script>

<main>
  <div
    class="bg-white dark:bg-gray-800 dark:text-white
    sticky top-0 z-[401] w-full shadow-md
    flex flex-row items-center justify-between px-10 py-1.5
    transition-colors duration-300"
  >
    <h1 class="text-2xl font-bold m-0">DILAN</h1>
    <ThemeMode />
  </div>
  {#if nodeData[0]}
    <div class="card flex flex-col md:flex-row gap-5">
      <div class="md:flex-[2.3]">
        <Map
          trackers={nodeData}
          selectedTrackerIds={selectedNodeProperty.id!}
        />
      </div>
      <div class="md:flex-1 flex-col">
        <NodeStatus
          trackers={nodeData}
          selectedTracker={selectedNodeProperty}
          {now}
          on:trackerChange={handleTrackerChange}
        />
        <div class="mt-4">
          <ButtonMedicine on:add={handleSubmitMedicine} />
        </div>
      </div>
    </div>
    {#each medicineData.filter((e) => e.esp_owner == selectedNodeProperty.esp_owner) as medicine}
      <div class="py-1.5">
        <MedicineContainer
          on:delete={handleDeleteMedicine}
          {medicine}
          node={selectedNodeProperty}
          {now}
        />
      </div>
    {/each}
  {:else}
    <div class="card p-8 text-center text-gray-500">Loading nodeData...</div>
  {/if}
</main>

<style>
  main {
    min-height: 100vh;
    width: 100%;
    background-color: #f9fafb;
    transition: background-color 0.3s ease;
    margin: 0;
    padding: 0;
  }

  :global(.dark) main {
    background-color: #111827;
  }

  :global(#app) {
    width: 100%;
  }
</style>
