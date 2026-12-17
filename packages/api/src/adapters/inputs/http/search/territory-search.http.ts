import { Controller, Get, Queries, Response, Route, Security, Tags } from "tsoa";
import searchEstablishments from "../../../../usecases/search/search-establishments";
import { toAddressDto } from "./search.mapper";

import type { HttpErrorInterface } from "core";
import type {
    TerritorySearchCriteria,
    TerritorySearchExerciseDto,
    TerritorySearchGeographyDto,
    TerritorySearchProgramsDto,
    TerritorySearchResultDto,
} from "dto";

interface TerritoryCriteriaQuery {
    postalCodes?: string;
    departmentCodes?: string;
    regionCodes?: string;
    keyword?: string;
    year?: number;
    minPaidCents?: number;
    maxPaidCents?: number;
    apeCode?: string;
    excludeClosed?: boolean;
}

interface TerritorySearchQuery extends TerritoryCriteriaQuery {
    programs?: string;
    page?: number;
}

function toCriteria(query: TerritoryCriteriaQuery): TerritorySearchCriteria {
    return {
        ...query,
        postalCodes: query.postalCodes?.split(",") ?? [],
        departmentCodes: query.departmentCodes?.split(",") ?? [],
        regionCodes: query.regionCodes?.split(",") ?? [],
    };
}

@Route("search/establishments")
@Security("jwt")
@Tags("Search Controller")
export class TerritorySearchHttp extends Controller {
    @Get("/")
    @Response<HttpErrorInterface>("400", "Critères de recherche invalides")
    @Response<HttpErrorInterface>("503", "Exercice temporairement indisponible")
    async search(@Queries() query: TerritorySearchQuery): Promise<TerritorySearchResultDto> {
        const { programs, page, ...criteria } = query;
        const { results, ...search } = await searchEstablishments.execute({
            ...toCriteria(criteria),
            programs: programs?.split(","),
            page,
        });
        return {
            ...search,
            resultats: results.map(({ address, ...result }) => ({ ...result, adresse: toAddressDto(address) })),
        };
    }

    @Get("/programs")
    @Response<HttpErrorInterface>("400", "Critères de recherche invalides")
    @Response<HttpErrorInterface>("503", "Exercice temporairement indisponible")
    programs(@Queries() query: TerritoryCriteriaQuery): Promise<TerritorySearchProgramsDto> {
        return searchEstablishments.programs(toCriteria(query));
    }

    @Get("/exercises")
    exercises(): Promise<TerritorySearchExerciseDto[]> {
        return searchEstablishments.exercises();
    }

    @Get("/geography")
    @Response<HttpErrorInterface>("503", "Référentiel géographique indisponible")
    geography(): Promise<TerritorySearchGeographyDto> {
        return searchEstablishments.geographyCatalog();
    }
}
