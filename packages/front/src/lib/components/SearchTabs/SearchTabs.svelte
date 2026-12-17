<script lang="ts">
    import { afterNavigate } from "$app/navigation";
    import type { Snippet } from "svelte";
    import Tabs from "$lib/dsfr/Tabs.svelte";
    import TabContent from "$lib/dsfr/TabContent.svelte";

    type SearchTab = "association" | "territory";

    type Props = {
        selected?: SearchTab;
        association: Snippet;
        territory: Snippet<[active: boolean]>;
    };

    let { selected = "association", association, territory }: Props = $props();

    const titles = ["Une association", "Un territoire"];
    let activeTab = $derived(selected);

    afterNavigate(({ type }) => {
        if (type === "popstate") activeTab = selected;
    });
</script>

<h1 class="fr-h3 fr-mb-3w">Que souhaitez-vous rechercher ?</h1>

<Tabs {titles} selectedIndex={activeTab === "territory" ? 1 : 0}>
    {#snippet tabContent()}
        <TabContent index={0} selected={selected === "association"} onDisclose={() => (activeTab = "association")}>
            {@render association()}
        </TabContent>
        <TabContent index={1} selected={selected === "territory"} onDisclose={() => (activeTab = "territory")}>
            {@render territory(activeTab === "territory")}
        </TabContent>
    {/snippet}
</Tabs>
