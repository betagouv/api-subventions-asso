import { BadRequestError, HttpError } from "core";
import type {
    TerritorySearchCriteria,
    TerritorySearchExerciseDto,
    TerritorySearchGeographyDto,
    TerritorySearchOptions,
    TerritorySearchProgramsDto,
    TerritorySearchLocations,
} from "dto";
import establishmentSearchAdapter, {
    type EstablishmentSearchAdapter,
    type EstablishmentSearchFilters,
} from "../../adapters/outputs/db/establishment-search/establishment-search.adapter";
import establishmentSearchExercisesAdapter, {
    type EstablishmentSearchExercisesAdapter,
} from "../../adapters/outputs/db/establishment-search/establishment-search-exercises.adapter";
import type { EstablishmentSearchDbo } from "../../adapters/outputs/db/establishment-search/establishment-search.dbo";
import geoAdapter, { type GeoAdapter } from "../../adapters/outputs/db/providers/geo-api/geo.adapter";
import stateBudgetProgramAdapter from "../../adapters/outputs/db/state-budget-program/state-budget-program.adapter";
import type { StateBudgetProgramPort } from "../../adapters/outputs/db/state-budget-program/state-budget-program.port";
import type PaginatedResult from "../../@types/PaginatedResult";
import type AsyncUseCase from "../../@types/use-case/AsyncUseCase";
import { tokenizeSearchText } from "./split-text-in-tokens";
import { isValidExercise, normalizeApeCode, normalizeBudgetProgram } from "./territory-search-codes";

const PAGE_SIZE = 20;

class ServiceUnavailableError extends HttpError {
    status = 503;
}

function normalizeCodes(codes: string[]) {
    return [...new Set(codes.map(code => code.trim().toUpperCase()))];
}

function isValidAmountRange(min = 0, max = Number.MAX_SAFE_INTEGER) {
    return Number.isSafeInteger(min) && Number.isSafeInteger(max) && min >= 0 && min <= max;
}

function toSearchResult(document: EstablishmentSearchDbo, programs: string[]) {
    const selected = programs.length
        ? document.statePrograms.filter(program => program.code !== null && programs.includes(program.code))
        : document.statePrograms;
    const engagementCount = new Set(selected.flatMap(program => program.engagementIds)).size;
    const paidCents = programs.length
        ? selected.reduce((total, program) => total + program.paidCents, 0)
        : document.statePaidCents;
    return {
        siret: document.siret,
        rna: document.rna,
        name: document.name,
        address: document.address,
        isHeadOffice: document.isHeadOffice,
        amountPaid: paidCents / 100,
        engagementCount: engagementCount || null,
    };
}

type SearchResults = PaginatedResult<ReturnType<typeof toSearchResult>[]> & TerritorySearchProgramsDto;

export class SearchEstablishments implements AsyncUseCase<TerritorySearchOptions, SearchResults> {
    constructor(
        private establishmentSearch: Pick<EstablishmentSearchAdapter, "search" | "findProgramCodes">,
        private exerciseCatalog: Pick<EstablishmentSearchExercisesAdapter, "find" | "findReady">,
        private geo: Pick<GeoAdapter, "findAll">,
        private programCatalog: Pick<StateBudgetProgramPort, "findAll">,
    ) {}

    async exercises(): Promise<TerritorySearchExerciseDto[]> {
        const exercises = await this.exerciseCatalog.findReady();
        return exercises.map(({ year }) => ({ year }));
    }

    private async getGeography() {
        const catalog = await this.geo.findAll();
        if (!catalog.length) throw new ServiceUnavailableError("Le référentiel géographique est indisponible.");

        return catalog;
    }

    async geographyCatalog(): Promise<TerritorySearchGeographyDto> {
        const catalog = await this.getGeography();
        const regions = new Map<string, string>();
        const departments = catalog.map(({ departmentCode, departmentName, regionCode, regionName }) => {
            regions.set(regionCode, regionName);
            return { code: departmentCode, nom: departmentName, codeRegion: regionCode };
        });
        return { departments, regions: [...regions].map(([code, nom]) => ({ code, nom })) };
    }

    async execute({ programs: programSelection = [], page = 1, ...criteria }: TerritorySearchOptions) {
        if (!Number.isSafeInteger((page - 1) * PAGE_SIZE) || !Number.isInteger(page) || page < 1) {
            throw new BadRequestError("Page invalide.");
        }
        const programs = programSelection.map(code => {
            const program = normalizeBudgetProgram(code);
            if (!program) throw new BadRequestError("Code de programme invalide.");
            return program;
        });
        const filters = await this.prepareSearch(criteria);
        const [{ documents, total }, programCodes] = await Promise.all([
            this.establishmentSearch.search(filters, programs, page, PAGE_SIZE),
            this.establishmentSearch.findProgramCodes(filters),
        ]);
        const { referenceYear, availablePrograms } = await this.publishedPrograms(filters, programCodes);
        return {
            referenceYear,
            page,
            nbPages: Math.ceil(total / PAGE_SIZE),
            total,
            results: documents.map(document => toSearchResult(document, programs)),
            availablePrograms,
        };
    }

    async programs(criteria: TerritorySearchCriteria): Promise<TerritorySearchProgramsDto> {
        const filters = await this.prepareSearch(criteria);
        const programCodes = await this.establishmentSearch.findProgramCodes(filters);
        return this.publishedPrograms(filters, programCodes);
    }

    private async prepareSearch(criteria: TerritorySearchCriteria): Promise<EstablishmentSearchFilters> {
        const { year, minPaidCents, maxPaidCents, apeCode, excludeClosed = true } = criteria;
        if (year !== undefined && !isValidExercise(year)) throw new BadRequestError("Exercice invalide.");
        if (!isValidAmountRange(minPaidCents, maxPaidCents)) {
            throw new BadRequestError("Fourchette de versements invalide.");
        }
        if (apeCode !== undefined && !/^\d{2}\.?\d{2}[A-Z]$/i.test(apeCode.trim())) {
            throw new BadRequestError("Code APE invalide.");
        }
        const geography = await this.geography(criteria);
        const { year: referenceYear, buildId } = await this.getPublishedExercise(year);
        const keyword = criteria.keyword?.trim();
        return {
            ...geography,
            year: referenceYear,
            buildId,
            tokens: keyword ? tokenizeSearchText(keyword) : undefined,
            apeCode: normalizeApeCode(apeCode),
            excludeClosed,
            minPaidCents,
            maxPaidCents,
        };
    }

    private async getPublishedExercise(year?: number, expectedBuildId?: string) {
        const exercise = await this.exerciseCatalog.find(year ?? new Date().getFullYear() - 1);
        if (!exercise && year !== undefined && !expectedBuildId) throw new BadRequestError("Exercice inconnu.");
        if (exercise?.status !== "ready" || (expectedBuildId && exercise.buildId !== expectedBuildId)) {
            throw new ServiceUnavailableError("L’exercice demandé est temporairement indisponible.");
        }
        return exercise;
    }

    private async publishedPrograms({ year, buildId }: EstablishmentSearchFilters, programCodes: string[]) {
        // Check that no import changed the index during the search
        await this.getPublishedExercise(year, buildId);
        const catalog = programCodes.length ? await this.programCatalog.findAll() : [];
        const labels = new Map(catalog.map(program => [String(program.code_programme), program.label_programme]));
        const availablePrograms = programCodes
            .sort((a, b) => Number(a) - Number(b))
            .map(code => ({ code, label: labels.get(code) ?? code }));
        return { referenceYear: year, availablePrograms };
    }

    private async geography(locations: TerritorySearchLocations) {
        const postalCodes = normalizeCodes(locations.postalCodes);
        const departmentCodes = normalizeCodes(locations.departmentCodes);
        const regionCodes = normalizeCodes(locations.regionCodes);
        if (!postalCodes.length && !departmentCodes.length && !regionCodes.length) {
            throw new BadRequestError("Sélectionnez au moins un territoire.");
        }
        if (postalCodes.some(code => !/^\d{5}$/.test(code))) {
            throw new BadRequestError("Code postal invalide.");
        }

        if (departmentCodes.length || regionCodes.length) {
            const catalog = await this.getGeography();
            const validDepartments = new Set(catalog.map(department => department.departmentCode));
            const validRegions = new Set(catalog.map(department => department.regionCode));
            if (
                departmentCodes.some(code => !validDepartments.has(code)) ||
                regionCodes.some(code => !validRegions.has(code))
            ) {
                throw new BadRequestError("Code département ou région invalide.");
            }
            for (const { departmentCode, regionCode } of catalog) {
                if (regionCodes.includes(regionCode)) departmentCodes.push(departmentCode);
            }
        }

        return { postalCodes, departmentCodes: [...new Set(departmentCodes)] };
    }
}

export default new SearchEstablishments(
    establishmentSearchAdapter,
    establishmentSearchExercisesAdapter,
    geoAdapter,
    stateBudgetProgramAdapter,
);
