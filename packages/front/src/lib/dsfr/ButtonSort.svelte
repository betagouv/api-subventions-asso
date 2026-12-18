<script lang="ts">
    let { sortDirection, id, label = "", onclick = () => {} } = $props();
</script>

<!-- aria-sort is kept on the button: DSFR uses it to render the sort direction icon -->
<!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
<button {id} {onclick} type="button" class="fr-btn--sort" aria-sort={sortDirection}>
    <span class="fr-sr-only">Trier{label ? ` par ${label}` : ""}</span>
</button>
