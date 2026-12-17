<script lang="ts">
    import { numberToEuro } from "$lib/helpers/dataHelper";

    let { minimum = $bindable(), maximum = $bindable() }: { minimum: number | undefined; maximum: number | undefined } =
        $props();

    const LIMIT = 10_000_000;
    const lower = $derived(Math.min((minimum ?? 0) / 100, LIMIT));
    const upper = $derived(Math.min((maximum ?? LIMIT * 100) / 100, LIMIT));
    const minimumLabel = $derived(numberToEuro((minimum ?? 0) / 100));
    const maximumLabel = $derived(maximum === undefined ? "10 M € ou plus" : numberToEuro(maximum / 100));

    function setMinimum(input: HTMLInputElement) {
        const value = Math.min(input.valueAsNumber, upper);
        input.valueAsNumber = value;
        minimum = value === 0 ? undefined : Math.round(value * 100);
    }

    function setMaximum(input: HTMLInputElement) {
        const value = Math.max(input.valueAsNumber, lower);
        input.valueAsNumber = value;
        maximum = value === LIMIT ? undefined : Math.round(value * 100);
    }
</script>

<p id="territory-search-amount-label" class="range-label fr-mb-1w">
    Total annuel versé par l’État, tous programmes confondus
</p>
<div class="fr-range fr-range--double" role="group" aria-labelledby="territory-search-amount-label">
    <label class="fr-sr-only" for="territory-search-minimum">Montant minimum</label>
    <input
        id="territory-search-minimum"
        type="range"
        min="0"
        max={LIMIT}
        step="1000"
        value={lower}
        aria-valuetext={minimumLabel}
        oninput={event => setMinimum(event.currentTarget)} />
    <label class="fr-sr-only" for="territory-search-maximum">Montant maximum</label>
    <input
        id="territory-search-maximum"
        type="range"
        min="0"
        max={LIMIT}
        step="1000"
        value={upper}
        aria-valuetext={maximumLabel}
        oninput={event => setMaximum(event.currentTarget)} />
</div>
<div class="range-values fr-text--xs fr-mb-0" aria-hidden="true">
    <span>Min : {minimumLabel}</span>
    <span>Max : {maximumLabel}</span>
</div>

<style>
    .range-label {
        grid-area: 1 / 1;
    }

    .fr-range {
        grid-area: 2 / 1;
    }

    .fr-range:global([data-fr-js-range])::before,
    .fr-range:global([data-fr-js-range])::after {
        top: 0.375rem;
    }

    .fr-range:global([data-fr-js-range]) input[type="range"]:nth-of-type(2) {
        top: 0;
    }

    .range-values {
        grid-area: 3 / 1;
        display: flex;
        justify-content: space-between;
        color: var(--text-mention-grey);
    }
</style>
