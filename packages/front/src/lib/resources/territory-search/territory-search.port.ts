import type {
    TerritorySearchCriteria,
    TerritorySearchExerciseDto,
    TerritorySearchGeographyDto,
    TerritorySearchOptions,
    TerritorySearchProgramsDto,
    TerritorySearchResultDto,
} from "dto";
import requestsService from "$lib/services/requests.service";
import { getTerritorySearchQuery } from "./territory-search.helper";

const BASE_PATH = "/search/establishments";

class TerritorySearchPort {
    async search(options: TerritorySearchOptions): Promise<TerritorySearchResultDto> {
        const query = getTerritorySearchQuery(options);
        return (await requestsService.get(`${BASE_PATH}?${query}`)).data;
    }

    async exercises(): Promise<TerritorySearchExerciseDto[]> {
        return (await requestsService.get(`${BASE_PATH}/exercises`)).data;
    }

    async geography(): Promise<TerritorySearchGeographyDto> {
        return (await requestsService.get(`${BASE_PATH}/geography`)).data;
    }

    async programs(criteria: TerritorySearchCriteria, signal: AbortSignal): Promise<TerritorySearchProgramsDto> {
        const query = getTerritorySearchQuery(criteria);
        return (await requestsService.get(`${BASE_PATH}/programs?${query}`, undefined, { signal })).data;
    }
}

const territorySearchPort = new TerritorySearchPort();

export default territorySearchPort;
