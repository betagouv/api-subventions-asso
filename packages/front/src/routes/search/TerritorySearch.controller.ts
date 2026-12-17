import { goto } from "$app/navigation";
import {
    getTerritorySearchUrl,
    hasTerritorySearchLocations,
    type TerritorySearchParams,
} from "$lib/resources/territory-search/territory-search.helper";
import type { TerritorySearchResultDto } from "dto";
import territorySearchPort from "$lib/resources/territory-search/territory-search.port";

export default class TerritorySearchController {
    readonly searchPromise: Promise<TerritorySearchResultDto | null>;

    constructor(params: TerritorySearchParams) {
        this.searchPromise = hasTerritorySearchLocations(params)
            ? territorySearchPort.search(params)
            : Promise.resolve(null);
    }

    getNbResultsLabel(total: number) {
        return total > 1 ? `${total} établissements` : `${total} établissement`;
    }

    copySearchUrl(url: string) {
        return navigator.clipboard.writeText(url);
    }

    onSubmit(params: TerritorySearchParams) {
        return goto(getTerritorySearchUrl({ ...params, page: 1 }));
    }
}
