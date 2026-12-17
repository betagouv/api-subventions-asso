import { goto } from "$app/navigation";
import territorySearchPort from "$lib/resources/territory-search/territory-search.port";
import TerritorySearchController from "./TerritorySearch.controller";

vi.mock("$app/navigation");
vi.mock("$lib/resources/territory-search/territory-search.port");

const PARAMS = { postalCodes: [], departmentCodes: [], regionCodes: [], keyword: "tennis", programs: ["163"] };

describe("TerritorySearchController", () => {
    it("waits for a territory before searching", async () => {
        const ctrl = new TerritorySearchController(PARAMS);
        expect(territorySearchPort.search).not.toHaveBeenCalled();
        await expect(ctrl.searchPromise).resolves.toBeNull();
    });

    it.each([{ postalCodes: ["01000"] }, { departmentCodes: ["73"] }, { regionCodes: ["11"] }])(
        "searches with %j",
        async location => {
            const params = { ...PARAMS, ...location };
            const result = { total: 0, page: 1, nbPages: 0, referenceYear: 2025, resultats: [], availablePrograms: [] };
            vi.mocked(territorySearchPort.search).mockResolvedValue(result);

            const ctrl = new TerritorySearchController(params);

            expect(territorySearchPort.search).toHaveBeenCalledWith(params);
            await expect(ctrl.searchPromise).resolves.toEqual(result);
        },
    );

    it("keeps the location and name option on an association search", () => {
        TerritorySearchController.onAssociationSubmit("tennis", "75", true);
        expect(goto).toHaveBeenCalledWith("/search/tennis?location=75&nameOnly=true");
    });

    it("resets the page when submitting new filters", () => {
        TerritorySearchController.onTerritorySubmit({ ...PARAMS, departmentCodes: ["73"], page: 3 });
        expect(goto).toHaveBeenCalledWith("/search?departmentCodes=73&keyword=tennis&programs=163");
    });
});
