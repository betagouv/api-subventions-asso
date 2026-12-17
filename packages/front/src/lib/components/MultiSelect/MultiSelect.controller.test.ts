import MultiSelectController from "./MultiSelect.controller";

describe("MultiSelectController", () => {
    const OPTIONS = [
        { value: "11", label: "11 - Île-de-France" },
        { value: "84", label: "84 - Auvergne-Rhône-Alpes" },
    ];

    it("filters by code or label regardless of case and accents", () => {
        expect(MultiSelectController.filterOptions(OPTIONS, "84")).toEqual([OPTIONS[1]]);
        expect(MultiSelectController.filterOptions(OPTIONS, " ILE ")).toEqual([OPTIONS[0]]);
    });

    it.each([
        [[], "Tous"],
        [["11"], "11 - Île-de-France"],
        [["11", "84"], "2 sélectionnés"],
    ])("labels the selection %j", (selected, expected) => {
        expect(MultiSelectController.getButtonLabel(OPTIONS, selected, "Tous")).toBe(expected);
    });

    it("adds and removes a value without changing the other selections", () => {
        const selected = MultiSelectController.toggle(["11"], "84");
        expect(selected).toEqual(["11", "84"]);
        expect(MultiSelectController.toggle(selected, "11")).toEqual(["84"]);
    });
});
