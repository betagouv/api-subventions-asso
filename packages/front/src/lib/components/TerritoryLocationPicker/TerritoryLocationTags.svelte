<script lang="ts">
    import type { TerritorySearchLocations } from "dto";
    import type { TerritoryLocationOptions } from "$lib/resources/territory-search/territory-search-geography";

    type Props = { locations: TerritorySearchLocations; catalog: TerritoryLocationOptions };

    let { locations = $bindable(), catalog }: Props = $props();

    const groups = $derived([
        { key: "postalCodes", label: "Code postal", options: [] },
        { key: "departmentCodes", label: "Département", options: catalog.departments },
        { key: "regionCodes", label: "Région", options: catalog.regions },
    ] as const);

    function remove(key: keyof TerritorySearchLocations, code: string) {
        locations[key] = locations[key].filter(value => value !== code);
    }
</script>

<ul class="fr-tags-group fr-mt-1w" aria-label="Territoires sélectionnés">
    {#each groups as group (group.key)}
        {#each locations[group.key] as code (code)}
            {@const label = `${group.label} ${group.options.find(option => option.value === code)?.label ?? code}`}
            <li>
                <button
                    type="button"
                    class="fr-tag fr-tag--sm fr-tag--dismiss"
                    aria-label="Retirer {label}"
                    onclick={() => remove(group.key, code)}>
                    {label}
                </button>
            </li>
        {/each}
    {/each}
</ul>
