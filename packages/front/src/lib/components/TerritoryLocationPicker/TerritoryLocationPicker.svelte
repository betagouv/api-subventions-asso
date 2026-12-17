<script lang="ts">
    import MultiSelect from "$lib/components/MultiSelect/MultiSelect.svelte";
    import type { TerritorySearchLocations } from "dto";
    import type { TerritoryLocationOptions } from "$lib/resources/territory-search/territory-search-geography";

    type Props = {
        locations: TerritorySearchLocations;
        catalog: TerritoryLocationOptions;
        error?: string;
        catalogLoading: boolean;
        catalogError: boolean;
        onRetryCatalog: () => void;
    };

    let { locations = $bindable(), catalog, error, catalogLoading, catalogError, onRetryCatalog }: Props = $props();

    const id = $props.id();
    let open = $state(false);
    let postalCode = $state("");
    let postalCodeError = $state("");
    let announcement = $state("");
    let trigger: HTMLButtonElement;
    let postalCodeInput = $state<HTMLInputElement>();
    const selectionCount = $derived(
        locations.postalCodes.length + locations.departmentCodes.length + locations.regionCodes.length,
    );

    function onKeydown(event: KeyboardEvent) {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        open = false;
        trigger.focus();
    }

    function addPostalCode() {
        const code = postalCode.trim();
        announcement = "";
        postalCodeInput?.focus();

        if (!/^\d{5}$/.test(code)) {
            postalCodeError = "Saisissez un code postal à 5 chiffres.";
            return;
        }
        if (locations.postalCodes.includes(code)) {
            postalCodeError = "Ce code postal est déjà ajouté.";
            return;
        }

        locations.postalCodes = [...locations.postalCodes, code];
        postalCode = "";
        postalCodeError = "";
        announcement = `Code postal ${code} ajouté`;
    }

    function onPostalCodeKeydown(event: KeyboardEvent) {
        if (event.key !== "Enter" || event.isComposing) return;
        event.preventDefault();
        addPostalCode();
    }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="picker" onkeydown={onKeydown}>
    <div>
        <span class="fr-label">Territoires</span>
        <button
            bind:this={trigger}
            id="{id}-button"
            type="button"
            class="fr-btn fr-btn--secondary fr-btn--icon-right fr-mt-1w"
            class:fr-icon-arrow-down-s-line={!open}
            class:fr-icon-arrow-up-s-line={open}
            aria-expanded={open}
            aria-controls="{id}-panel"
            aria-label={selectionCount === 0 ? "Sélectionner les territoires" : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onclick={() => (open = !open)}>
            {#if selectionCount === 0}
                Sélectionner un ou plusieurs territoires
            {:else if selectionCount === 1}
                1 territoire sélectionné
            {:else}
                {selectionCount} territoires sélectionnés
            {/if}
        </button>
        {#if error}
            <p id="{id}-error" class="fr-error-text" role="alert">{error}</p>
        {/if}
    </div>

    <div id="{id}-panel" class="panel fr-p-2w" hidden={!open}>
        {#if open}
            <div class="fields">
                <div class="fr-input-group fr-mb-0" class:fr-input-group--error={postalCodeError}>
                    <label class="fr-label" for="{id}-postal-code">Codes postaux</label>
                    <div class="postal-code">
                        <input
                            bind:this={postalCodeInput}
                            bind:value={postalCode}
                            id="{id}-postal-code"
                            class="fr-input"
                            class:fr-input--error={postalCodeError}
                            type="search"
                            inputmode="numeric"
                            autocomplete="off"
                            placeholder="Ex. 75013"
                            aria-invalid={postalCodeError ? "true" : undefined}
                            aria-describedby={postalCodeError ? `${id}-postal-code-error` : undefined}
                            oninput={() => (postalCodeError = "")}
                            onkeydown={onPostalCodeKeydown} />
                        <button
                            type="button"
                            class="fr-btn fr-btn--secondary"
                            aria-label="Ajouter le code postal"
                            onclick={addPostalCode}>
                            Ajouter
                        </button>
                    </div>
                    {#if postalCodeError}
                        <p id="{id}-postal-code-error" class="fr-error-text" role="alert">{postalCodeError}</p>
                    {/if}
                    <span class="fr-sr-only" role="status">{announcement}</span>
                </div>

                <MultiSelect
                    id="{id}-departments"
                    label="Départements"
                    options={catalog.departments}
                    bind:selected={locations.departmentCodes}
                    searchLabel="Rechercher un département"
                    searchPlaceholder="Nom ou code"
                    disabled={catalogLoading || !catalog.departments.length} />

                <MultiSelect
                    id="{id}-regions"
                    label="Régions"
                    options={catalog.regions}
                    bind:selected={locations.regionCodes}
                    searchLabel="Rechercher une région"
                    searchPlaceholder="Nom ou code"
                    disabled={catalogLoading || !catalog.regions.length} />
            </div>
            {#if catalogLoading}
                <p class="fr-hint-text fr-mb-0" role="status">Chargement des départements et régions…</p>
            {:else if catalogError}
                <p class="fr-error-text" role="alert">Impossible de charger les départements et régions.</p>
                <button type="button" class="fr-btn fr-btn--secondary fr-btn--sm" onclick={onRetryCatalog}>
                    Réessayer
                </button>
            {/if}
        {/if}
    </div>
</div>

<style>
    .picker {
        display: contents;
    }

    .panel {
        grid-column: 1 / -1;
        background-color: var(--background-alt-grey);
    }

    .fields {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
        gap: 1.5rem;
    }

    .postal-code {
        display: flex;
        gap: 0.5rem;
        margin-top: 0.5rem;
    }

    .postal-code .fr-input {
        min-width: 0;
        margin-top: 0;
    }
</style>
