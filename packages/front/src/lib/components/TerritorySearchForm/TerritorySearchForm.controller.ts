import type { TerritorySearchCriteria, TerritorySearchExerciseDto, TerritorySearchLocations } from "dto";
import Store from "$lib/core/Store";
import { getTerritorySearchGeography } from "$lib/resources/territory-search/territory-search-geography";
import {
    getTerritorySearchCriteriaKey,
    getTerritorySearchDefaultYear,
    type TerritorySearchParams,
} from "$lib/resources/territory-search/territory-search.helper";
import territorySearchPort from "$lib/resources/territory-search/territory-search.port";

type TerritoryFilters = Omit<TerritorySearchParams, keyof TerritorySearchLocations | "keyword" | "page">;

function createCatalog<T>(request: () => Promise<T>) {
    const state = new Store<{ data?: T; status: "idle" | "loading" | "error" }>({ status: "idle" });

    async function load() {
        if (state.value.data || state.value.status === "loading") return;
        state.set({ status: "loading" });
        try {
            state.set({ status: "idle", data: await request() });
        } catch {
            state.set({ status: "error" });
        }
    }

    return { state, load };
}

export default class TerritorySearchFormController {
    readonly defaultYear = getTerritorySearchDefaultYear();
    readonly geography = createCatalog(getTerritorySearchGeography);
    readonly exercises = createCatalog(() => territorySearchPort.exercises());
    readonly initialLocations: TerritorySearchLocations;
    readonly initialCriteriaKey: string;

    constructor(initial: Partial<TerritorySearchParams> = {}) {
        this.initialLocations = {
            postalCodes: initial.postalCodes ?? [],
            departmentCodes: initial.departmentCodes ?? [],
            regionCodes: initial.regionCodes ?? [],
        };
        this.initialCriteriaKey = getTerritorySearchCriteriaKey({ ...initial, ...this.initialLocations });
    }

    getFilters(params: Partial<TerritoryFilters> = {}) {
        return {
            programs: params.programs ?? [],
            year: params.year,
            minPaidCents: params.minPaidCents,
            maxPaidCents: params.maxPaidCents,
            apeCode: params.apeCode ?? "",
            excludeClosed: params.excludeClosed ?? true,
        };
    }

    getCriteria(locations: TerritorySearchLocations, keyword: string, filters: TerritoryFilters) {
        return {
            ...locations,
            keyword: keyword.trim(),
            year: filters.year,
            minPaidCents: filters.minPaidCents,
            maxPaidCents: filters.maxPaidCents,
            apeCode: filters.apeCode?.trim().toUpperCase() ?? "",
            excludeClosed: filters.excludeClosed,
        };
    }

    getYears(exercises: TerritorySearchExerciseDto[] = [], year?: number) {
        const options = exercises.map(exercise => exercise.year);
        if (year !== undefined && !options.includes(year)) options.unshift(year);
        if (!options.includes(this.defaultYear)) options.unshift(this.defaultYear);
        return options;
    }

    countFilters(filters: TerritoryFilters) {
        return (
            filters.programs.length +
            Number(filters.year !== undefined && filters.year !== this.defaultYear) +
            Number(filters.minPaidCents !== undefined || filters.maxPaidCents !== undefined) +
            Number(Boolean(filters.apeCode?.trim())) +
            Number(filters.excludeClosed === false)
        );
    }

    isValidApe(apeCode: string) {
        return !apeCode || /^\d{2}\.?\d{2}[A-Z]$/.test(apeCode);
    }

    validateFilters(criteria: TerritorySearchCriteria) {
        const { minPaidCents: min = 0, maxPaidCents: max = Number.MAX_SAFE_INTEGER } = criteria;
        if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || min > max) {
            return "Renseignez une fourchette de versements valide.";
        }
        if (!this.isValidApe(criteria.apeCode ?? "")) return "Saisissez un code APE au format 93.12Z.";
    }
}
