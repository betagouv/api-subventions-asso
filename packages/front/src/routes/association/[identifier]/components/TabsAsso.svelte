<script lang="ts">
    import Establishments from "./Establishments/Establishments.svelte";
    import Bodacc from "./Bodacc/Bodacc.svelte";
    import Tabs from "$lib/dsfr/Tabs.svelte";
    import TabContent from "$lib/dsfr/TabContent.svelte";
    import Documents from "$lib/components/Documents/Documents.svelte";
    import { currentAssociation } from "$lib/store/association.store";
    import GrantDashboard from "$lib/components/GrantDashboard/GrantDashboard.svelte";

    interface Props {
        // import Stats from "./Stats/Stats.svelte";
        titles: string[];
        associationIdentifier: string;
    }

    let { titles, associationIdentifier }: Props = $props();
</script>

<Tabs {titles} label="Informations sur l'association">
    {#snippet tabContent()}
        {#each titles as _title, index (_title)}
            <TabContent selected={index === 0} {index}>
                {#if index === 0}
                    <GrantDashboard structureId={associationIdentifier} />
                    <!-- {:else if index === 1} // Uncomment when stats are available
                    <Stats /> -->
                {:else if index === 1}
                    <Documents resource={$currentAssociation} />
                {:else if index === 2}
                    <Establishments />
                {:else}
                    <Bodacc bodacc={$currentAssociation.bodacc} />
                {/if}
            </TabContent>
        {/each}
    {/snippet}
</Tabs>
