import type {
    StateBudgetProgramOption,
    TerritorySearchCriteria,
    TerritorySearchLocations,
    TerritorySearchOptions,
} from "dto";
import type { MultiSelectOption } from "$lib/components/MultiSelect/MultiSelect.controller";

export const TERRITORY_SEARCH_PATH = "/search";
const TERRITORY_LOCATION_QUERY_KEYS = ["postalCodes", "departmentCodes", "regionCodes"] as const;

export interface TerritorySearchParams extends TerritorySearchOptions {
    keyword: string;
    programs: string[];
}

function normalizeCodes(codes: string[], pattern: RegExp): string[] {
    return [...new Set(codes.map(code => code.trim().toUpperCase()).filter(code => pattern.test(code)))];
}

export function normalizeTerritorySearchLocations(locations: TerritorySearchLocations): TerritorySearchLocations {
    return {
        postalCodes: normalizeCodes(locations.postalCodes, /^\d{5}$/),
        departmentCodes: normalizeCodes(locations.departmentCodes, /^(?:\d{2,3}|2[AB])$/),
        regionCodes: normalizeCodes(locations.regionCodes, /^\d{2}$/),
    };
}

export function hasTerritorySearchLocations(locations: TerritorySearchLocations) {
    return TERRITORY_LOCATION_QUERY_KEYS.some(key => locations[key].length > 0);
}

export function getTerritorySearchDefaultYear() {
    return new Date().getFullYear() - 1;
}

export function getTerritorySearchCriteriaKey(params: TerritorySearchCriteria): string {
    const year = params.year ?? getTerritorySearchDefaultYear();
    const criteria = { ...params, year, programs: undefined, page: undefined };
    return getTerritorySearchQuery(criteria, { sortLocations: true }).toString();
}

export function getTerritorySearchQuery(options: TerritorySearchOptions, { sortLocations = false } = {}) {
    const params = new URLSearchParams();
    const normalizedLocations = normalizeTerritorySearchLocations(options);
    for (const key of TERRITORY_LOCATION_QUERY_KEYS) {
        const codes = normalizedLocations[key];
        if (sortLocations) codes.sort();
        if (codes.length) params.set(key, codes.join(","));
    }
    const keyword = options.keyword?.trim();
    if (keyword) params.set("keyword", keyword);
    if (options.programs?.length) params.set("programs", options.programs.join(","));
    if (options.year !== undefined) params.set("year", String(options.year));
    if (options.page !== undefined && options.page !== 1) params.set("page", String(options.page));
    if (options.minPaidCents !== undefined) params.set("minPaidCents", String(options.minPaidCents));
    if (options.maxPaidCents !== undefined) params.set("maxPaidCents", String(options.maxPaidCents));
    if (options.apeCode?.trim()) params.set("apeCode", options.apeCode.trim().toUpperCase());
    if (options.excludeClosed === false) params.set("excludeClosed", "false");
    return params;
}

export function getTerritorySearchUrl(options: TerritorySearchParams): string {
    const query = getTerritorySearchQuery(options).toString();
    return query ? `${TERRITORY_SEARCH_PATH}?${query}` : TERRITORY_SEARCH_PATH;
}

export function isTerritorySearchUrl(searchParams: URLSearchParams): boolean {
    return TERRITORY_LOCATION_QUERY_KEYS.some(key => searchParams.has(key));
}

function readInteger(params: URLSearchParams, key: string, minimum: number) {
    const raw = params.get(key);
    if (!raw || !/^\d+$/.test(raw)) return undefined;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value >= minimum ? value : undefined;
}

export function getTerritorySearchParams(searchParams: URLSearchParams): TerritorySearchParams {
    const readCodes = (key: string) => searchParams.get(key)?.split(",") ?? [];
    const programs = readCodes("programs").map(code => code.trim());
    const year = readInteger(searchParams, "year", 1000);
    const page = readInteger(searchParams, "page", 1);
    const minimum = readInteger(searchParams, "minPaidCents", 0);
    const maximum = readInteger(searchParams, "maxPaidCents", 0);
    const apeCode = searchParams.get("apeCode")?.trim().toUpperCase();
    return {
        ...normalizeTerritorySearchLocations({
            postalCodes: readCodes("postalCodes"),
            departmentCodes: readCodes("departmentCodes"),
            regionCodes: readCodes("regionCodes"),
        }),
        keyword: searchParams.get("keyword")?.trim() ?? "",
        programs: [...new Set(programs.filter(Boolean))],
        ...(year !== undefined && { year }),
        ...(page !== undefined && { page }),
        ...(minimum !== undefined && { minPaidCents: minimum }),
        ...(maximum !== undefined && { maxPaidCents: maximum }),
        ...(apeCode && { apeCode }),
        ...(searchParams.get("excludeClosed") === "false" && { excludeClosed: false }),
    };
}

export function toProgramOptions(programs: StateBudgetProgramOption[]): MultiSelectOption[] {
    return programs.map(program => ({
        value: program.code,
        label: program.code === program.label ? program.code : `${program.code} - ${program.label}`,
    }));
}
