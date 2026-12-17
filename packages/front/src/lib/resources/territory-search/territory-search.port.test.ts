import requestsService from "$lib/services/requests.service";
import territorySearchPort from "./territory-search.port";

vi.mock("$lib/services/requests.service", () => ({ default: { get: vi.fn() } }));

const get = vi.mocked(requestsService.get, { partial: true });
const locations = { postalCodes: ["01000"], departmentCodes: [], regionCodes: [] };

describe("TerritorySearchPort", () => {
    it("requests a page of results with the selected programs", async () => {
        const data = { total: 0, resultats: [] };
        get.mockResolvedValue({ data });

        const result = await territorySearchPort.search({ ...locations, programs: ["101", "163"], page: 2 });

        expect(get).toHaveBeenCalledWith("/search/establishments?postalCodes=01000&programs=101%2C163&page=2");
        expect(result).toEqual(data);
    });

    it.each(["exercises", "geography"] as const)("loads the %s catalog", async catalog => {
        get.mockResolvedValue({ data: {} });
        await territorySearchPort[catalog]();
        expect(get).toHaveBeenCalledWith(`/search/establishments/${catalog}`);
    });

    it("passes the filters and cancellation signal when loading programs", async () => {
        const { signal } = new AbortController();
        get.mockResolvedValue({ data: {} });

        await territorySearchPort.programs({ ...locations, year: 2025 }, signal);

        expect(get).toHaveBeenCalledWith("/search/establishments/programs?postalCodes=01000&year=2025", undefined, {
            signal,
        });
    });
});
