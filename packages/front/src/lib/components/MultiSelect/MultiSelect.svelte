<script lang="ts">
    import MultiSelectController, { type MultiSelectOption } from "./MultiSelect.controller";

    type Props = {
        id: string;
        label: string;
        options: MultiSelectOption[];
        selected?: string[];
        allLabel?: string;
        searchLabel: string;
        searchPlaceholder: string;
        disabled?: boolean;
        loading?: boolean;
    };

    let {
        id,
        label,
        options,
        selected = $bindable([]),
        allLabel,
        searchLabel,
        searchPlaceholder,
        disabled = false,
        loading = false,
    }: Props = $props();

    let open = $state(false);
    let query = $state("");
    let root: HTMLDivElement;
    let trigger: HTMLButtonElement;

    const filteredOptions = $derived(MultiSelectController.filterOptions(options, query));
    const buttonLabel = $derived(MultiSelectController.getButtonLabel(options, selected, allLabel ?? "Choisir…"));

    $effect(() => {
        if (disabled) open = false;
    });

    function close({ focusTrigger = false } = {}) {
        open = false;
        query = "";
        if (focusTrigger) trigger.focus();
    }

    function onWindowClick(event: MouseEvent) {
        if (open && !root.contains(event.target as Node)) close();
    }

    function onKeydown(event: KeyboardEvent) {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        close({ focusTrigger: true });
    }

    function onAllClick(event: MouseEvent) {
        if (!selected.length) event.preventDefault();
        else selected = [];
    }
</script>

<svelte:window onclick={onWindowClick} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="fr-select-group multiselect" bind:this={root} onkeydown={onKeydown}>
    <label class="fr-label" for="{id}-button">
        {label}
    </label>
    <button
        bind:this={trigger}
        id="{id}-button"
        class="fr-select trigger"
        type="button"
        aria-expanded={open}
        aria-controls="{id}-panel"
        aria-busy={loading || undefined}
        {disabled}
        onclick={() => (open ? close() : (open = true))}>
        {loading ? "Chargement…" : buttonLabel}
    </button>

    {#if open}
        <div id="{id}-panel" class="panel">
            <div class="search">
                <label class="fr-sr-only" for="{id}-search">{searchLabel}</label>
                <input
                    id="{id}-search"
                    class="fr-input"
                    type="search"
                    autocomplete="off"
                    placeholder={searchPlaceholder}
                    bind:value={query}
                    onkeydown={event => {
                        if (event.key === "Enter") event.preventDefault();
                    }} />
            </div>
            <fieldset class="fr-fieldset fr-mb-0 options" aria-labelledby="{id}-legend">
                <legend class="fr-sr-only" id="{id}-legend">{label}</legend>
                {#if allLabel}
                    <div class="fr-fieldset__element all">
                        <div class="fr-checkbox-group fr-checkbox-group--sm">
                            <input type="checkbox" id="{id}-all" checked={!selected.length} onclick={onAllClick} />
                            <label class="fr-label" for="{id}-all">{allLabel}</label>
                        </div>
                    </div>
                {/if}
                {#each filteredOptions as option (option.value)}
                    <div class="fr-fieldset__element">
                        <div class="fr-checkbox-group fr-checkbox-group--sm">
                            <input
                                type="checkbox"
                                id="{id}-{option.value}"
                                value={option.value}
                                checked={selected.includes(option.value)}
                                onchange={() => (selected = MultiSelectController.toggle(selected, option.value))} />
                            <label class="fr-label" for="{id}-{option.value}">{option.label}</label>
                        </div>
                    </div>
                {:else}
                    <p class="fr-text--sm fr-mb-0 fr-px-2w" aria-live="polite">Aucun résultat</p>
                {/each}
            </fieldset>
        </div>
    {/if}
</div>

<style>
    .trigger {
        text-align: left;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .panel {
        margin-top: 0.25rem;
        border: 1px solid var(--border-default-grey);
        background-color: var(--background-default-grey);
    }

    .panel > .search {
        padding: 1rem;
        border-bottom: 1px solid var(--border-default-grey);
    }

    .panel > .options {
        max-height: 18rem;
        overflow-y: auto;
        padding: 0.75rem 1rem 0.5rem;
        margin: 0;
    }

    .options > .all {
        padding-bottom: 0.75rem;
        border-bottom: 1px solid var(--border-default-grey);
    }
</style>
