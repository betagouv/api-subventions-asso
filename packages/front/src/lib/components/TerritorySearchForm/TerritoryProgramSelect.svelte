<script lang="ts">
    import MultiSelectController from "$lib/components/MultiSelect/MultiSelect.controller";
    import MultiSelect from "$lib/components/MultiSelect/MultiSelect.svelte";
    import type { TerritorySearchCriteria, TerritorySearchProgramsDto } from "dto";
    import TerritoryProgramSelectController from "./TerritoryProgramSelect.controller";
    import { hasTerritorySearchLocations } from "$lib/resources/territory-search/territory-search.helper";

    type Props = {
        active: boolean;
        criteria: TerritorySearchCriteria;
        apeIsValid: boolean;
        searchPromise?: Promise<TerritorySearchProgramsDto | null>;
        programs: string[];
    };

    let { active, criteria, apeIsValid, searchPromise, programs = $bindable() }: Props = $props();

    const ctrl = new TerritoryProgramSelectController();
    const { options: programOptions, status: programsStatus } = ctrl;
    let programsRetry = $state(0);
    const hasLocations = $derived(hasTerritorySearchLocations(criteria));
    const programsMessage = $derived.by(() => {
        if (!hasLocations) return "Sélectionnez un territoire pour afficher les programmes.";
        if (!apeIsValid) return "Renseignez un code APE valide pour actualiser les programmes.";
        if ($programsStatus === "error") return "Les programmes sont indisponibles.";
        if ($programsStatus === "ready" && !$programOptions.length) return "Aucun programme pour ces critères.";
    });
    const selectablePrograms = $derived(ctrl.getSelectablePrograms($programOptions, programs));
    const selectedPrograms = $derived(MultiSelectController.getSelectedOptions(selectablePrograms, programs));

    $effect(() => {
        if (!active) return;
        if (!hasLocations || !apeIsValid) {
            ctrl.reset();
            return;
        }
        return ctrl.load(criteria, programsRetry === 0 ? searchPromise : undefined);
    });
</script>

<div class="programs-field">
    <MultiSelect
        id="territory-search-programs"
        label="Programme budgétaire (État)"
        options={selectablePrograms}
        bind:selected={programs}
        allLabel="Tous les programmes"
        searchLabel="Rechercher un programme"
        searchPlaceholder="Numéro ou intitulé (ex. 163)"
        loading={$programsStatus === "loading"}
        disabled={$programsStatus !== "ready" || !$programOptions.length} />
    <div aria-live="polite">
        {#if programsMessage}
            <p class="fr-hint-text fr-mt-1v fr-mb-0">{programsMessage}</p>
        {/if}
    </div>
    {#if $programsStatus === "error"}
        <button class="fr-link fr-text--sm" type="button" onclick={() => programsRetry++}>Réessayer</button>
    {/if}
    {#if selectedPrograms.length}
        <ul class="fr-tags-group fr-mt-3w fr-mb-0" aria-label="Programmes sélectionnés" role="list">
            {#each selectedPrograms as program (program.value)}
                <li>
                    <button
                        type="button"
                        class="fr-tag fr-tag--sm fr-tag--dismiss"
                        aria-label="Retirer {program.label}"
                        onclick={() => (programs = MultiSelectController.toggle(programs, program.value))}>
                        {program.label}
                    </button>
                </li>
            {/each}
        </ul>
    {/if}
</div>

<style>
    .programs-field :global(.fr-select-group) {
        margin-bottom: 0;
    }
</style>
