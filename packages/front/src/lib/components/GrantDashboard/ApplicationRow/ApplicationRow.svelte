<script lang="ts">
    import Badge from "$lib/dsfr/Badge.svelte";
    import type { TableCell } from "$lib/dsfr/TableCell.types";
    import TableCellTitle from "$lib/dsfr/TableCellTitle.svelte";
    import TableCellDesc from "$lib/dsfr/TableCellDesc.svelte";
    import StatusLabel from "$lib/components/GrantDashboard/StatutLabel/StatusLabel.svelte";

    interface Props {
        cells: TableCell[] | null;
        onclick?: () => void;
    }

    let { cells, onclick = () => {} }: Props = $props();

    // TODO: find a way with TS to infer type on key check (line 26-28)
    // hint: type annotations is supposed to work with Svelte 5
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const notypecheck = (x: any) => x;

    const openModal = cells?.length;
    const cellsLength = 6;
</script>

{#if cells}
    {#each cells as cell, i (i)}
        <td
            class="clickable application"
            {onclick}
            aria-controls={openModal ? "fr-modal" : undefined}
            data-fr-opened={openModal ? "true" : "false"}>
            {#if i === 0 && openModal}
                <!-- @CLAUDE: keyboard / screen reader access to the modal, visually hidden (the whole cell is clickable) -->
                <button
                    type="button"
                    class="fr-sr-only"
                    aria-controls="fr-modal"
                    data-fr-opened="false"
                    onclick={event => {
                        event.stopPropagation();
                        onclick();
                    }}>
                    Voir le détail de la demande de subvention
                </button>
            {/if}
            {#if cell.badge}
                {#if notypecheck(cell.badge).status}
                    <StatusLabel status={notypecheck(cell.badge).status} />
                {:else}
                    <Badge small={true} {...notypecheck(cell.badge)} />
                {/if}
            {/if}
            {#if !cell.badge && !cell.title && !cell.desc}
                <TableCellDesc position="center">-</TableCellDesc>
            {:else}
                {#if cell.title}
                    <TableCellTitle>{cell.title}</TableCellTitle>
                {/if}
                {#if cell.desc}
                    <TableCellDesc>{cell.desc}</TableCellDesc>
                {/if}
            {/if}
        </td>
    {/each}
{:else}
    <td colspan={cellsLength} class="fr-cell--center">Nous ne disposons pas encore de cette information.</td>
{/if}

<style>
    td.application {
        padding: 1rem 0.5rem;
    }

    td.clickable {
        cursor: pointer;
    }

    :global(tr):has(:global(td.application:hover)) td.clickable.application,
    :global(tr):has(:global(td.application:focus-within)) td.clickable.application {
        background-color: var(--background-alt-grey);
    }
</style>
