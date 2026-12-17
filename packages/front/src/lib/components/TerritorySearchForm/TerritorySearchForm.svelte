<script lang="ts">
    import TerritoryProgramSelect from "./TerritoryProgramSelect.svelte";
    import SpellcheckedInput from "$lib/components/SpellcheckedInput/SpellcheckedInput.svelte";
    import TerritoryLocationPicker from "$lib/components/TerritoryLocationPicker/TerritoryLocationPicker.svelte";
    import TerritoryLocationTags from "$lib/components/TerritoryLocationPicker/TerritoryLocationTags.svelte";
    import { untrack } from "svelte";
    import type { TerritorySearchProgramsDto } from "dto";
    import TerritorySearchFormController from "./TerritorySearchForm.controller";
    import {
        getTerritorySearchCriteriaKey,
        hasTerritorySearchLocations,
        type TerritorySearchParams,
    } from "$lib/resources/territory-search/territory-search.helper";
    import TerritoryAmountRange from "./TerritoryAmountRange.svelte";

    type Props = {
        active: boolean;
        initialParams?: Partial<TerritorySearchParams>;
        searchPromise?: Promise<TerritorySearchProgramsDto | null>;
        onSubmit: (params: TerritorySearchParams) => void;
    };

    let { active, initialParams = {}, searchPromise, onSubmit }: Props = $props();

    const initial = untrack(() => initialParams);
    const ctrl = new TerritorySearchFormController(initial);
    const { defaultYear, initialCriteriaKey } = ctrl;
    const { state: geography, load: loadCatalog } = ctrl.geography;
    const { state: exercises, load: loadExercises } = ctrl.exercises;
    const initialFilters = ctrl.getFilters(initial);

    let locations = $state(ctrl.initialLocations);
    let keyword = $state(initial.keyword ?? "");
    const filters = $state(initialFilters);
    let locationError = $state<string | undefined>();
    let filterError = $state<string | undefined>();
    let filtersOpen = $state(ctrl.countFilters(initialFilters) > 0);

    const catalog = $derived($geography.data ?? { departments: [], regions: [] });
    const years = $derived(ctrl.getYears($exercises.data, filters.year));
    const criteria = $derived(ctrl.getCriteria(locations, keyword, filters));
    const hasLocations = $derived(hasTerritorySearchLocations(locations));
    const criteriaKey = $derived(getTerritorySearchCriteriaKey(criteria));
    const apeIsValid = $derived(ctrl.isValidApe(criteria.apeCode));
    const nbActiveFilters = $derived(ctrl.countFilters(filters));

    $effect(() => {
        if (hasLocations) locationError = undefined;
    });

    $effect(() => {
        if (active) void untrack(loadCatalog);
    });

    $effect(() => {
        if (active && filtersOpen) void untrack(loadExercises);
    });

    function resetFilters() {
        Object.assign(filters, ctrl.getFilters());
        filterError = undefined;
    }

    function handleSubmit() {
        if (!hasLocations) {
            locationError = "Sélectionnez au moins un territoire.";
            return;
        }

        locationError = undefined;
        filterError = ctrl.validateFilters(criteria);
        if (filterError) {
            filtersOpen = true;
            return;
        }
        onSubmit({ ...criteria, programs: filters.programs });
    }
</script>

<form class="search" novalidate onsubmit={event => (event.preventDefault(), handleSubmit())}>
    <div class="fields">
        <TerritoryLocationPicker
            bind:locations
            {catalog}
            catalogLoading={$geography.status === "loading"}
            catalogError={$geography.status === "error"}
            error={locationError}
            onRetryCatalog={loadCatalog} />
        <div class="keyword-field">
            <label class="fr-label" for="territory-search-keyword">Mot-clé (facultatif)</label>
            <SpellcheckedInput
                id="territory-search-keyword"
                name="territory-search-keyword"
                placeholder="Ex : Tennis Club, petite enfance..."
                describedBy="territory-search-keyword-hint"
                bind:value={keyword} />
            <p id="territory-search-keyword-hint" class="fr-text--sm fr-mt-2v fr-mb-0">
                Le mot-clé est recherché dans le nom et l’objet social des associations.
            </p>
        </div>
        <button type="submit" class="fr-btn submit">
            <span class="fr-icon-search-line" aria-hidden="true"></span>
            <span>Rechercher</span>
        </button>
    </div>
    {#if hasLocations}
        <TerritoryLocationTags bind:locations {catalog} />
    {/if}

    <div class="filters-actions fr-mt-3w">
        <button
            type="button"
            class="fr-btn fr-btn--tertiary fr-btn--sm fr-btn--icon-left fr-icon-filter-line"
            aria-expanded={filtersOpen}
            aria-controls="territory-search-filters"
            onclick={() => (filtersOpen = !filtersOpen)}>
            Affiner la recherche{nbActiveFilters ? ` (${nbActiveFilters})` : ""}
        </button>
        {#if nbActiveFilters}
            <button type="button" class="fr-link fr-text--sm" onclick={resetFilters}>Réinitialiser</button>
        {/if}
    </div>

    <div id="territory-search-filters" class="filters fr-mt-2w fr-p-3w" hidden={!filtersOpen}>
        <div class="filters-grid">
            <div class="fr-select-group fr-mb-0">
                <label class="fr-label" for="territory-search-year">Année de référence</label>
                <select
                    id="territory-search-year"
                    class="fr-select"
                    bind:value={
                        () => filters.year ?? defaultYear,
                        value => (filters.year = value === defaultYear ? undefined : value)
                    }
                    disabled={$exercises.status === "loading"}>
                    {#each years as option (option)}
                        <option value={option}>{option}</option>
                    {/each}
                </select>
                {#if $exercises.status === "error"}
                    <p class="fr-error-text">Le catalogue des exercices est indisponible.</p>
                    <button class="fr-link fr-text--sm" type="button" onclick={loadExercises}>Réessayer</button>
                {/if}
            </div>
            <TerritoryProgramSelect
                active={active && filtersOpen}
                {criteria}
                {apeIsValid}
                searchPromise={criteriaKey === initialCriteriaKey ? searchPromise : undefined}
                bind:programs={filters.programs} />
            <div class="fr-input-group fr-mb-0">
                <label class="fr-label" for="territory-search-ape">Code APE</label>
                <input
                    id="territory-search-ape"
                    class="fr-input"
                    type="text"
                    placeholder="Ex. 93.12Z"
                    bind:value={filters.apeCode} />
            </div>
        </div>
        {#if filterError}
            <p class="fr-error-text" role="alert">{filterError}</p>
        {/if}
        <hr class="fr-mt-3w fr-pb-2w" />
        <div class="amount-filters">
            <TerritoryAmountRange bind:minimum={filters.minPaidCents} bind:maximum={filters.maxPaidCents} />
            <div class="fr-checkbox-group">
                <input id="territory-search-exclude-closed" type="checkbox" bind:checked={filters.excludeClosed} />
                <label class="fr-label" for="territory-search-exclude-closed">
                    Ne pas afficher les établissements fermés
                </label>
            </div>
        </div>
        <hr class="fr-mt-3w fr-pb-2w" />
        <div class="filters-footer">
            <button type="button" class="fr-btn fr-btn--tertiary fr-btn--sm" onclick={resetFilters}>
                Réinitialiser les filtres
            </button>
        </div>
    </div>
</form>

<style>
    .search > .fields {
        display: grid;
        grid-template-columns: minmax(16rem, 0.6fr) minmax(0, 1fr) auto;
        gap: 1rem;
    }

    .fields > .submit {
        grid-area: 1 / 3;
        align-self: start;
        margin-top: 2rem;
    }

    .fields > .keyword-field {
        grid-area: 1 / 2;
    }

    .filters-actions {
        display: flex;
        align-items: center;
        gap: 1rem;
    }

    .filters {
        background-color: var(--background-alt-grey);
    }

    .filters-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr);
        gap: 1.5rem;
    }

    .amount-filters {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.75fr);
        align-items: start;
        column-gap: 1.5rem;
    }

    .amount-filters .fr-checkbox-group {
        grid-area: 2 / 2;
    }

    .filters-footer {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        justify-content: flex-end;
    }

    @media (--dsfr-max-width-lg) {
        .search > .fields {
            grid-template-columns: 1fr;
        }

        .fields > .submit {
            margin-top: 0;
        }

        .fields > .keyword-field,
        .fields > .submit {
            grid-area: auto;
        }
    }

    @media (--dsfr-max-width-md) {
        .filters-grid,
        .amount-filters {
            grid-template-columns: 1fr;
        }

        .amount-filters .fr-checkbox-group {
            grid-area: 4 / 1;
            margin-top: 1rem;
        }
    }
</style>
