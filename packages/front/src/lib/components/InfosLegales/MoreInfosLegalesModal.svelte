<script lang="ts">
    import type Store from "$lib/core/Store";
    import { data } from "$lib/store/modal.store";
    import Table from "$lib/dsfr/Table.svelte";

    import Alert from "$lib/dsfr/Alert.svelte";
    import ModalContent from "$lib/dsfr/ModalContent.svelte";
    interface Props {
        children?: import("svelte").Snippet;
    }

    let { children }: Props = $props();
    const dataWithType = data as unknown as Store<{
        headers: string[];
        rows: string[][];
    }>;
</script>

<ModalContent title="Détail des informations recueillies">
    <Alert small={true} role="none">Certaines formulations peuvent différer selon les fournisseurs de données</Alert>
    <Table
        title="Détail des informations recueillies"
        hideTitle={true}
        rows={$dataWithType.rows}
        bordered={false}
        scrollable={false}>
        {#snippet headers()}
            {#if children}{@render children()}{:else}
                {#each $dataWithType.headers as header (header)}
                    <th scope="col">{header}</th>
                {/each}
            {/if}
        {/snippet}
    </Table>
</ModalContent>
