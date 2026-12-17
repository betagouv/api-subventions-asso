import territorySearchPort from "$lib/resources/territory-search/territory-search.port";
import TerritorySearchFormController from "./TerritorySearchForm.controller";

vi.mock("$lib/resources/territory-search/territory-search.port");

describe("TerritorySearchFormController", () => {
    it("normalizes the keyword and APE code without narrowing programs to the current selection", () => {
        const ctrl = new TerritorySearchFormController({ departmentCodes: ["73"] });
        const filters = ctrl.getFilters({ programs: ["163"], apeCode: " 93.12z ", minPaidCents: 0 });
        const criteria = ctrl.getCriteria(ctrl.initialLocations, " tennis ", filters);

        expect(criteria).toMatchObject({
            departmentCodes: ["73"],
            keyword: "tennis",
            apeCode: "93.12Z",
            minPaidCents: 0,
            excludeClosed: true,
        });
        expect(criteria).not.toHaveProperty("programs");
        expect(ctrl.validateFilters(criteria)).toBeUndefined();
    });

    it("keeps the selected and default years when absent from the catalog", () => {
        const ctrl = new TerritorySearchFormController();
        const year = ctrl.defaultYear;
        expect(ctrl.getYears([{ year: year - 2 }], year - 1)).toEqual([year, year - 1, year - 2]);
        expect(ctrl.getYears([{ year }], year)).toEqual([year]);
    });

    it("rejects inverted bounds and incomplete APE codes", () => {
        const ctrl = new TerritorySearchFormController();
        expect(ctrl.validateFilters({ ...ctrl.initialLocations, minPaidCents: 200, maxPaidCents: 100 })).toBe(
            "Renseignez une fourchette de versements valide.",
        );
        expect(ctrl.validateFilters({ ...ctrl.initialLocations, apeCode: "93.12" })).toBe(
            "Saisissez un code APE au format 93.12Z.",
        );
    });

    it("retries a failed catalog request and reuses a successful one", async () => {
        const ctrl = new TerritorySearchFormController();
        const exercises = [{ year: 2025 }];
        vi.mocked(territorySearchPort.exercises).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(exercises);

        await ctrl.exercises.load();
        expect(ctrl.exercises.state.value.status).toBe("error");
        await Promise.all([ctrl.exercises.load(), ctrl.exercises.load()]);
        await ctrl.exercises.load();

        expect(ctrl.exercises.state.value.data).toEqual(exercises);
        expect(territorySearchPort.exercises).toHaveBeenCalledTimes(2);
    });
});
