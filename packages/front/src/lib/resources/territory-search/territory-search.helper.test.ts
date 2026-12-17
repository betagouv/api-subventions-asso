import {
    getTerritorySearchCriteriaKey,
    getTerritorySearchParams,
    getTerritorySearchUrl,
    isTerritorySearchUrl,
    toProgramOptions,
} from "./territory-search.helper";

const EMPTY_PARAMS = { postalCodes: [], departmentCodes: [], regionCodes: [], keyword: "", programs: [] };

describe("territory search URLs", () => {
    it("omits empty filters", () => {
        expect(getTerritorySearchUrl(EMPTY_PARAMS)).toBe("/search");
        expect(getTerritorySearchUrl({ ...EMPTY_PARAMS, departmentCodes: ["73"], keyword: " " })).toBe(
            "/search?departmentCodes=73",
        );
    });

    it("keeps all filters and the page in a shared URL", () => {
        const params = {
            postalCodes: ["75013", "01000"],
            departmentCodes: ["94", "2A"],
            regionCodes: ["94"],
            keyword: "tennis club",
            programs: ["163", "147"],
            year: 2024,
            page: 2,
            minPaidCents: 0,
            maxPaidCents: 1000000,
            apeCode: "93.12Z",
            excludeClosed: false,
        };
        const url = new URL(getTerritorySearchUrl(params), "http://localhost");
        expect(getTerritorySearchParams(url.searchParams)).toEqual(params);
    });

    it("normalizes codes and removes invalid or duplicate selections", () => {
        const query = new URLSearchParams({
            postalCodes: "01000,75,01000",
            departmentCodes: "2a,2A,974,75013",
            regionCodes: "11,2B,04,974",
            programs: "163,,147,163",
        });
        expect(getTerritorySearchParams(query)).toEqual({
            postalCodes: ["01000"],
            departmentCodes: ["2A", "974"],
            regionCodes: ["11", "04"],
            programs: ["163", "147"],
            keyword: "",
        });
    });

    it.each(["postalCodes", "departmentCodes", "regionCodes"])("opens the territory tab for %s", key => {
        expect(isTerritorySearchUrl(new URLSearchParams(key))).toBe(true);
    });

    it("keeps the association tab for a keyword alone", () => {
        expect(isTerritorySearchUrl(new URLSearchParams("keyword=tennis"))).toBe(false);
    });
});

describe("getTerritorySearchCriteriaKey", () => {
    const params = { ...EMPTY_PARAMS, postalCodes: ["75013", "01000"], departmentCodes: ["11"], keyword: "tennis" };
    const key = getTerritorySearchCriteriaKey(params);

    it("ignores location order, selected programs and pagination", () => {
        const refined = { ...params, postalCodes: ["01000", "75013"], programs: ["147"], page: 2 };
        expect(getTerritorySearchCriteriaKey(refined)).toBe(key);
    });

    it.each([{ keyword: "sport" }, { minPaidCents: 1000000 }, { departmentCodes: [], regionCodes: ["11"] }])(
        "updates the key when filters change to %j",
        filter => {
            expect(getTerritorySearchCriteriaKey({ ...params, ...filter })).not.toBe(key);
        },
    );
});

it("shows the program code only once", () => {
    const options = toProgramOptions([
        { code: "163", label: "163" },
        { code: "219", label: "Sport" },
    ]);
    expect(options).toEqual([
        { value: "163", label: "163" },
        { value: "219", label: "219 - Sport" },
    ]);
});
