<script lang="ts">
    import Table from "$lib/dsfr/Table.svelte";
    import TableRow from "$lib/dsfr/TableRow.svelte";

    import { data } from "$lib/store/modal.store";
    import { numberToEuro, valueOrHyphen } from "$lib/helpers/dataHelper";
    import { dateToDDMMYYYY } from "$lib/helpers/dateHelper";
    interface Props {
        children?: import("svelte").Snippet;
    }

    let { children }: Props = $props();

    const headerLabels = ["Montant", "Domaine fonctionnel", "Activité", "Centre financier", "Date", "Programme"];
    const tableId = "payments-modal";
</script>

<h1 id="fr-modal-title" class="fr-sr-only">Détail des versements</h1>
{#if $data.payments}
    <Table id={tableId} srTitle="Détail des versements">
        {#snippet headers()}
            {#if children}{@render children()}{:else}
                {#each headerLabels as header (header)}
                    <th scope="col">{header}</th>
                {/each}
            {/if}
        {/snippet}
        {#each $data.payments as payment, index (index)}
            <TableRow id={tableId} {index}>
                <td class="primary">{valueOrHyphen(numberToEuro(payment.montant))}</td>
                <td>{valueOrHyphen(payment.action)}</td>
                <td>{valueOrHyphen(payment.activite)}</td>
                <td>{valueOrHyphen(payment.libelleCentreFinancier)}</td>
                <td>{valueOrHyphen(dateToDDMMYYYY(new Date(payment.dateOperation)))}</td>
                <td>{payment.programme ? `${payment.numeroProgramme} - ${valueOrHyphen(payment.programme)}` : "-"}</td>
            </TableRow>
        {/each}
    </Table>
{/if}
