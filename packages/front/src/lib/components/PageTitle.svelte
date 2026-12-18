<script lang="ts">
    // @CLAUDE
    // RGAA 8.6: each page must have a relevant title.
    // Only one <title> must be rendered per page: the root layout does not define one.
    interface Props {
        title?: string;
    }

    let { title = undefined }: Props = $props();

    const fullTitle = $derived(title ? `${title} - Data.Subvention` : "Data.Subvention");
</script>

<svelte:head>
    <title>{fullTitle}</title>
</svelte:head>
