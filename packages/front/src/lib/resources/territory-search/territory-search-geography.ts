import type { MultiSelectOption } from "$lib/components/MultiSelect/MultiSelect.controller";
import territorySearchPort from "./territory-search.port";

export type TerritoryLocationOptions = { departments: MultiSelectOption[]; regions: MultiSelectOption[] };

function toOptions(entries: { code: string; nom: string }[]): MultiSelectOption[] {
    return entries
        .map(({ code, nom }) => ({ value: code, label: `${code} - ${nom}` }))
        .sort((a, b) => a.value.localeCompare(b.value, "fr", { numeric: true }));
}

let catalog: Promise<TerritoryLocationOptions> | undefined;

export function getTerritorySearchGeography() {
    catalog ??= territorySearchPort
        .geography()
        .then(({ departments, regions }) => ({ departments: toOptions(departments), regions: toOptions(regions) }))
        .catch(error => {
            catalog = undefined;
            throw error;
        });
    return catalog;
}
