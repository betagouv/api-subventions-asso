import territorySearchPort from "$lib/resources/territory-search/territory-search.port";
import TerritoryProgramSelectController from "./TerritoryProgramSelect.controller";

vi.mock("$lib/resources/territory-search/territory-search.port");

const CRITERIA = { postalCodes: ["75001"], departmentCodes: [], regionCodes: [] };
const RESULT = { referenceYear: 2025, availablePrograms: [{ code: "163", label: "Jeunesse" }] };

describe("TerritoryProgramSelectController", () => {
    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it("reuses the search result and remembers labels for selected programs missing from new options", async () => {
        const ctrl = new TerritoryProgramSelectController();
        const pending = Promise.resolve(RESULT);
        ctrl.load(CRITERIA, pending);
        await pending;

        expect(territorySearchPort.programs).not.toHaveBeenCalled();
        expect(ctrl.options.value).toEqual([{ value: "163", label: "163 - Jeunesse" }]);
        ctrl.reset();
        expect(ctrl.getSelectablePrograms(ctrl.options.value, ["163", "101"])).toEqual([
            { value: "163", label: "163 - Jeunesse" },
            { value: "101", label: "101" },
        ]);
    });

    it("only requests programs for the last criteria after typing", async () => {
        vi.useFakeTimers();
        vi.mocked(territorySearchPort.programs).mockResolvedValueOnce(RESULT);
        const ctrl = new TerritoryProgramSelectController();
        const cancel = ctrl.load({ ...CRITERIA, keyword: "te" });
        cancel();
        const criteria = { ...CRITERIA, keyword: "tennis" };
        ctrl.load(criteria);
        expect(territorySearchPort.programs).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(250);

        expect(territorySearchPort.programs).toHaveBeenCalledTimes(1);
        expect(territorySearchPort.programs).toHaveBeenCalledWith(criteria, expect.any(AbortSignal));
        expect(ctrl.status.value).toBe("ready");
    });

    it("ignores a pending result after the effect is cleaned up", async () => {
        const ctrl = new TerritoryProgramSelectController();
        const pending = Promise.resolve(RESULT);
        const cancel = ctrl.load(CRITERIA, pending);
        cancel();
        ctrl.reset();
        await pending;

        expect(ctrl.options.value).toEqual([]);
        expect(ctrl.status.value).toBe("idle");
    });
});
