<script lang="ts">
    import { goto } from "$app/navigation";
    import TerritorySearchController from "./TerritorySearch.controller";
    import AssociationSearchForm from "$lib/components/AssociationSearchForm/AssociationSearchForm.svelte";
    import SearchTabs from "$lib/components/SearchTabs/SearchTabs.svelte";
    import Spinner from "$lib/components/Spinner.svelte";
    import TerritoryEstablishmentResult from "$lib/components/TerritoryEstablishmentResult/TerritoryEstablishmentResult.svelte";
    import TerritorySearchForm from "$lib/components/TerritorySearchForm/TerritorySearchForm.svelte";
    import ErrorAlert from "$lib/components/ErrorAlert.svelte";
    import { getAssociationSearchUrl } from "$lib/resources/associations/association.helper";
    import Pagination from "$lib/dsfr/Pagination.svelte";
    import Store from "$lib/core/Store";
    import HttpError from "$lib/errors/HttpError";
    import { ServiceUnavailableError } from "$lib/errors";
    import {
        getTerritorySearchCriteriaKey,
        getTerritorySearchParams,
        getTerritorySearchUrl,
        isTerritorySearchUrl,
    } from "$lib/resources/territory-search/territory-search.helper";
    import { page } from "$lib/store/kit.store";

    const params = $derived(getTerritorySearchParams($page.url.searchParams));
    let searchRetry = $state(0);
    const ctrl = $derived.by(() => {
        void searchRetry;
        return new TerritorySearchController(params);
    });
    const currentPage = $derived(new Store(params.page ?? 1));
    const criteriaKey = $derived(getTerritorySearchCriteriaKey(params));
    const formKey = $derived(JSON.stringify([criteriaKey, params.programs, params.page]));
    const selectedTab = $derived(isTerritorySearchUrl($page.url.searchParams) ? "territory" : "association");

    const SHARE_FEEDBACK_MS = 3000;
    let shareStatus = $state<"idle" | "copied" | "error">("idle");
    let shareTimeout: number | undefined;

    async function shareSearch(url: string) {
        try {
            await ctrl.copySearchUrl(new URL(url, window.location.origin).href);
            shareStatus = "copied";
        } catch {
            shareStatus = "error";
        }
        window.clearTimeout(shareTimeout);
        shareTimeout = window.setTimeout(() => (shareStatus = "idle"), SHARE_FEEDBACK_MS);
    }
</script>

<div class="fr-my-6v">
    <!-- Remount the tabs so DSFR selects the right tab after navigation -->
    {#key selectedTab}
        <SearchTabs selected={selectedTab}>
            {#snippet association()}
                <AssociationSearchForm
                    onSubmit={(value, location, nameOnly) =>
                        goto(getAssociationSearchUrl(value, location, nameOnly))} />

                <div class="fr-mt-6w">
                    <p class="fr-text--bold">Pour faciliter l’affichage des résultats :</p>
                    <ul>
                        <li>Utiliser un terme d’au moins 3 lettres</li>
                        <li>Complétez avec un code postal ou département</li>
                        <li>La recherche tolère les fautes de frappe, les accents et les termes proches</li>
                    </ul>
                </div>
            {/snippet}
            {#snippet territory(active)}
                {#key formKey}
                    <TerritorySearchForm
                        {active}
                        initialParams={params}
                        searchPromise={ctrl.searchPromise}
                        onSubmit={newParams => ctrl.onSubmit(newParams)} />
                {/key}

                {#await ctrl.searchPromise}
                    <div class="fr-mt-5w">
                        <Spinner description="Recherche en cours..." />
                    </div>
                {:then searchResult}
                    {#if searchResult}
                        {@const hrefForPage = (page = params.page) =>
                            getTerritorySearchUrl({ ...params, year: searchResult.referenceYear, page })}
                        <section class="fr-mt-5w" aria-labelledby="territory-search-results-title">
                            <div class="header fr-mb-2w">
                                <h2 id="territory-search-results-title" class="fr-h5 fr-mb-0">
                                    {ctrl.getNbResultsLabel(searchResult.total)}
                                </h2>
                                <button
                                    type="button"
                                    class="share-link fr-link fr-link--icon-right"
                                    class:fr-icon-link={shareStatus === "idle"}
                                    class:fr-icon-check-line={shareStatus === "copied"}
                                    class:fr-icon-error-warning-line={shareStatus === "error"}
                                    onclick={() => shareSearch(hrefForPage())}>
                                    {#if shareStatus === "copied"}
                                        Lien copié
                                    {:else if shareStatus === "error"}
                                        Copie impossible
                                    {:else}
                                        Partager cette recherche
                                    {/if}
                                </button>
                            </div>
                            <p class="fr-sr-only" aria-live="polite">
                                {#if shareStatus === "copied"}
                                    Le lien de la recherche a été copié dans le presse-papiers.
                                {:else if shareStatus === "error"}
                                    Le lien de la recherche n’a pas pu être copié.
                                {/if}
                            </p>
                            <p class="fr-text--md fr-mb-2w">
                                Versements de l’État en <strong>{searchResult.referenceYear}</strong>
                                (Chorus national).
                                {#if params.programs.length}
                                    Montants affichés pour {params.programs.length === 1
                                        ? "le programme"
                                        : "les programmes"}
                                    {new Intl.ListFormat("fr").format(params.programs)}.
                                {/if}
                            </p>

                            {#if searchResult.resultats.length}
                                <ul class="results fr-raw-list fr-mb-0" role="list">
                                    {#each searchResult.resultats as establishment (establishment.siret)}
                                        <li>
                                            <TerritoryEstablishmentResult
                                                {establishment}
                                                hasSelectedPrograms={params.programs.length > 0} />
                                        </li>
                                    {/each}
                                </ul>
                            {:else if searchResult.total === 0}
                                <p>Aucun établissement ne correspond à ces critères.</p>
                            {:else}
                                <p>Cette page ne contient aucun résultat.</p>
                                <a class="fr-link" href={hrefForPage(1)}>Revenir à la première page</a>
                            {/if}
                            {#if searchResult.nbPages > 1 && searchResult.page <= searchResult.nbPages}
                                <div class="fr-mt-5w">
                                    <Pagination totalPages={searchResult.nbPages} {currentPage} {hrefForPage} />
                                </div>
                            {/if}
                        </section>
                    {/if}
                {:catch error}
                    <div class="fr-mt-5w">
                        {#if error instanceof ServiceUnavailableError}
                            <ErrorAlert message={error.message || "La recherche territoriale est indisponible."} />
                            <button
                                type="button"
                                class="fr-btn fr-btn--secondary fr-mt-2w"
                                onclick={() => searchRetry++}>
                                Réessayer
                            </button>
                        {:else if error instanceof HttpError && error.httpCode === 400}
                            <ErrorAlert message={error.message || "Les critères de recherche sont invalides."} />
                        {:else}
                            <ErrorAlert message="Une erreur est survenue lors de la recherche, veuillez réessayer." />
                        {/if}
                    </div>
                {/await}
            {/snippet}
        </SearchTabs>
    {/key}
</div>

<style>
    .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.5rem 1rem;
    }

    .share-link {
        border-bottom: 1px solid currentColor;
    }

    .results {
        display: grid;
        gap: 1rem;
    }
</style>
