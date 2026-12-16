<script lang="ts">
    import SpellcheckedInput from "$lib/components/SpellcheckedInput/SpellcheckedInput.svelte";

    interface Props {
        // build a unique id from timestamp if not given
        id?: string;
        large?: boolean;
        placeholder?: string;
        disableIfEmpty?: boolean;
        value?: string | undefined;
        label?: string;
        onSubmit?: (value: string | undefined) => void;
        onReset?: () => void;
    }

    let {
        id = Date.now().toString(),
        large = true,
        placeholder = "Nom, n°RNA, n°SIREN ou SIRET",
        disableIfEmpty = true,
        value = $bindable(undefined),
        label = undefined,
        onSubmit = () => undefined,
        onReset = () => undefined,
    }: Props = $props();

    async function handleReset() {
        if (value === "") onReset();
    }

    function handleSubmit() {
        onSubmit(value);
    }
</script>

<div class="fr-grid-row fr-grid-row--center fr-grid-row--gutters">
    <div class="fr-col fr-col-lg-12">
        <form
            onsubmit={event => {
                event.preventDefault();
                handleSubmit();
            }}>
            <div class="fr-search-bar" class:fr-search-bar--lg={large} id="search-bar-{id}">
                <!-- DSFR visually hides the search bar label -->
                <label class="fr-label" for="search-input-{id}">
                    {label || placeholder || "Rechercher"}
                </label>
                <SpellcheckedInput
                    {placeholder}
                    id="search-input-{id}"
                    name="search-input"
                    bind:value
                    oninput={handleReset} />
                <button class="fr-btn" title="Rechercher" disabled={!value && disableIfEmpty}>Rechercher</button>
            </div>
        </form>
    </div>
</div>
