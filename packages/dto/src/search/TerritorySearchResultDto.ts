import type { StateBudgetProgramOption } from "./StateBudgetProgramOption";
import type { TerritorySearchEstablishmentDto } from "./TerritorySearchEstablishmentDto";
import type { PaginatedResultDto } from "./PaginatedResultDto";

export interface TerritorySearchProgramsDto {
    referenceYear: number;
    availablePrograms: StateBudgetProgramOption[];
}

export interface TerritorySearchResultDto
    extends PaginatedResultDto<TerritorySearchEstablishmentDto>, TerritorySearchProgramsDto {}

export interface TerritorySearchExerciseDto {
    year: number;
}
