import { getTerritorySearchGeography } from "./territory-search-geography";
import territorySearchPort from "./territory-search.port";

vi.mock("./territory-search.port", () => ({ default: { geography: vi.fn() } }));

it("retries a failed request and caches the sorted territory options", async () => {
    const geography = vi.mocked(territorySearchPort.geography);
    geography.mockRejectedValueOnce(new Error("Catalog unavailable")).mockResolvedValueOnce({
        departments: [
            { code: "75", nom: "Paris", codeRegion: "11" },
            { code: "01", nom: "Ain", codeRegion: "84" },
        ],
        regions: [{ code: "11", nom: "Île-de-France" }],
    });

    await expect(getTerritorySearchGeography()).rejects.toThrow("Catalog unavailable");

    const options = await getTerritorySearchGeography();
    expect(options).toEqual({
        departments: [
            { value: "01", label: "01 - Ain" },
            { value: "75", label: "75 - Paris" },
        ],
        regions: [{ value: "11", label: "11 - Île-de-France" }],
    });
    await getTerritorySearchGeography();
    expect(geography).toHaveBeenCalledTimes(2);
});
