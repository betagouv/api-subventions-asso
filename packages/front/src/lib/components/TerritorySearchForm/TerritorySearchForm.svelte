<script lang="ts">
    import TerritoryProgramSelect from "./TerritoryProgramSelect.svelte";
    import SpellcheckedInput from "$lib/components/SpellcheckedInput/SpellcheckedInput.svelte";
    import TerritoryLocationPicker from "$lib/components/TerritoryLocationPicker/TerritoryLocationPicker.svelte";
    import TerritoryLocationTags from "$lib/components/TerritoryLocationPicker/TerritoryLocationTags.svelte";
    import { untrack } from "svelte";
    import type { TerritorySearchProgramsDto, TerritorySearchLocations } from "dto";
    import { getTerritorySearchGeography } from "$lib/resources/territory-search/territory-search-geography";
    import territorySearchPort from "$lib/resources/territory-search/territory-search.port";
    import {
        getTerritorySearchCriteriaKey,
        getTerritorySearchDefaultYear,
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

    // svelte-ignore state_referenced_locally
    const initial: TerritorySearchParams = {
        postalCodes: [],
        departmentCodes: [],
        regionCodes: [],
        keyword: "",
        programs: [],
        ...initialParams,
    };
    const initialCriteriaKey = getTerritorySearchCriteriaKey(initial);
    const defaultYear = getTerritorySearchDefaultYear();

    let locations = $state<TerritorySearchLocations>({
        postalCodes: initial.postalCodes,
        departmentCodes: initial.departmentCodes,
        regionCodes: initial.regionCodes,
    });
    let keyword = $state(initial.keyword);
    let programs = $state<string[]>(initial.programs);
    let year = $state(initial.year);
    let minimum = $state(initial.minPaidCents);
    let maximum = $state(initial.maxPaidCents);
    let apeCode = $state(initial.apeCode ?? "");
    let excludeClosed = $state(initial.excludeClosed ?? true);
    let locationError = $state<string | undefined>();
    let filterError = $state<string | undefined>();
    let filtersOpen = $state(countFilters(initial) > 0);

    const { state: geography, load: loadCatalog } = createCatalog(getTerritorySearchGeography);
    const { state: exercises, load: loadExercises } = createCatalog(() => territorySearchPort.exercises());
    const catalog = $derived(geography.data ?? { departments: [], regions: [] });
    const years = $derived.by(() => {
        const options = exercises.data?.map(exercise => exercise.year) ?? [];
        if (year !== undefined && !options.includes(year)) options.unshift(year);
        if (!options.includes(defaultYear)) options.unshift(defaultYear);
        return options;
    });

    const criteria = $derived({
        ...locations,
        keyword: keyword.trim(),
        year,
        minPaidCents: minimum,
        maxPaidCents: maximum,
        apeCode: apeCode.trim().toUpperCase(),
        excludeClosed,
    });
    const hasLocations = $derived(hasTerritorySearchLocations(locations));
    const criteriaKey = $derived(getTerritorySearchCriteriaKey(criteria));
    const apeIsValid = $derived(!criteria.apeCode || /^\d{2}\.?\d{2}[A-Z]$/.test(criteria.apeCode));
    const nbActiveFilters = $derived(countFilters({ ...criteria, programs }));

    function countFilters(filters: TerritorySearchParams) {
        return (
            filters.programs.length +
            Number(filters.year !== undefined && filters.year !== defaultYear) +
            Number(filters.minPaidCents !== undefined || filters.maxPaidCents !== undefined) +
            Number(Boolean(filters.apeCode?.trim())) +
            Number(filters.excludeClosed === false)
        );
    }

    function createCatalog<T>(request: () => Promise<T>) {
        const state = $state<{ data?: T; status: "idle" | "loading" | "error" }>({ status: "idle" });
        async function load() {
            if (state.data || state.status === "loading") return;
            state.status = "loading";
            try {
                state.data = await request();
                state.status = "idle";
            } catch {
                state.status = "error";
            }
        }
        return { state, load };
    }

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
        year = undefined;
        minimum = undefined;
        maximum = undefined;
        apeCode = "";
        excludeClosed = true;
        programs = [];
        filterError = undefined;
    }

    function validateFilters() {
        const { minPaidCents: min = 0, maxPaidCents: max = Number.MAX_SAFE_INTEGER } = criteria;
        if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || min > max) {
            return "Renseignez une fourchette de versements valide.";
        }
        if (!apeIsValid) return "Saisissez un code APE au format 93.12Z.";
    }

    function handleSubmit() {
        if (!hasLocations) {
            locationError = "Sélectionnez au moins un territoire.";
            return;
        }

        locationError = undefined;
        filterError = validateFilters();
        if (filterError) {
            filtersOpen = true;
            return;
        }
        onSubmit({ ...criteria, programs });
    }
</script>

<form class="search" novalidate onsubmit={event => (event.preventDefault(), handleSubmit())}>
    <div class="fields">
        <TerritoryLocationPicker
            bind:locations
            {catalog}
            catalogLoading={geography.status === "loading"}
            catalogError={geography.status === "error"}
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
                    bind:value={() => year ?? defaultYear, value => (year = value === defaultYear ? undefined : value)}
                    disabled={exercises.status === "loading"}>
                    {#each years as option (option)}
                        <option value={option}>{option}</option>
                    {/each}
                </select>
                {#if exercises.status === "error"}
                    <p class="fr-error-text">Le catalogue des exercices est indisponible.</p>
                    <button class="fr-link fr-text--sm" type="button" onclick={loadExercises}>Réessayer</button>
                {/if}
            </div>
            <TerritoryProgramSelect
                active={active && filtersOpen}
                {criteria}
                {apeIsValid}
                searchPromise={criteriaKey === initialCriteriaKey ? searchPromise : undefined}
                bind:programs />
            <div class="fr-input-group fr-mb-0">
                <label class="fr-label" for="territory-search-ape">Code APE</label>
                <input
                    id="territory-search-ape"
                    class="fr-input"
                    type="text"
                    placeholder="Ex. 93.12Z"
                    bind:value={apeCode} />
            </div>
        </div>
        {#if filterError}
            <p class="fr-error-text" role="alert">{filterError}</p>
        {/if}
        <hr class="fr-mt-3w fr-pb-2w" />
        <div class="amount-filters">
            <TerritoryAmountRange bind:minimum bind:maximum />
            <div class="fr-checkbox-group">
                <input id="territory-search-exclude-closed" type="checkbox" bind:checked={excludeClosed} />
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
