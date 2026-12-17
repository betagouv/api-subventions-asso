import fs from "fs";
import DEFAULT_ASSOCIATION from "../../../../../../tests/__fixtures__/association.fixture";
import { CheckIdentifierIsFromAssoUseCase } from "../../../../../modules/associations/use-cases/check-identifier-is-from-asso.use-case";
import { ChorusService } from "../../../../../modules/providers/chorus/chorus.service";
import { SaveChorusDbos } from "../../../../../modules/providers/chorus/use-cases/save-dbos";
import { SaveChorusFseDbos } from "../../../../../modules/providers/chorus/use-cases/save-fse-dbos";
import { UpdateFlatByExercise } from "../../../../../modules/providers/chorus/use-cases/update-flat-by-exercise";
import { CHORUS_DBOS } from "../../../../outputs/db/providers/chorus/chorus.fixtures";
import { ChorusPipeline } from "./chorus.pipeline";
import { ChorusParser } from "./chorus.parser";
import { PARSED_DATA } from "./chorus.fixtures";

describe("Chorus Pipeline", () => {
    const mockSaveDbos = { execute: jest.fn() } as unknown as jest.Mocked<SaveChorusDbos>;
    const mockSaveFseDbos = { execute: jest.fn() } as unknown as jest.Mocked<SaveChorusFseDbos>;
    const mockCheckIsAsso = {
        execute: jest.fn(),
    } as unknown as jest.Mocked<CheckIdentifierIsFromAssoUseCase>;
    const mockChorusService = { syncFlat: jest.fn() } as unknown as jest.Mocked<ChorusService>; // @TODO = jest.fn() as unknown as jest.Mocked<> this a use case
    const mockUpdateFlatByExercise = { execute: jest.fn() } as unknown as jest.Mocked<UpdateFlatByExercise>;

    const mockTerritorySearch = { execute: jest.fn() };

    const pipeline = new ChorusPipeline(
        mockSaveDbos,
        mockSaveFseDbos,
        mockCheckIsAsso,
        mockChorusService,
        mockUpdateFlatByExercise,
        mockTerritorySearch,
    );

    beforeEach(() => {
        mockCheckIsAsso.execute.mockResolvedValue(true);
    });

    describe("territory search", () => {
        beforeEach(() => {
            jest.spyOn(fs, "readFileSync").mockReturnValueOnce(Buffer.alloc(0));
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it("rebuilds each accepted national exercise once", async () => {
            jest.spyOn(ChorusParser, "fromBuffer").mockReturnValue({
                national: [
                    PARSED_DATA[0],
                    PARSED_DATA[1],
                    { ...PARSED_DATA[0], "Exercice comptable": 2024 },
                    { ...PARSED_DATA[0], "Exercice comptable": 2023, "Branche CODE": "Z000" },
                ],
                european: null,
            });

            await pipeline.run("chorus.xlsx");

            expect(mockTerritorySearch.execute.mock.calls).toEqual([[2025], [2024]]);
        });

        it("propagates rebuild errors", async () => {
            jest.spyOn(ChorusParser, "fromBuffer").mockReturnValue({ national: [PARSED_DATA[0]], european: null });
            mockTerritorySearch.execute.mockRejectedValueOnce(new Error("rebuild failed"));

            await expect(pipeline.run("chorus.xlsx")).rejects.toThrow("rebuild failed");
        });

        it("skips European-only imports", async () => {
            jest.spyOn(ChorusParser, "fromBuffer").mockReturnValue({
                national: null,
                european: [{ ...PARSED_DATA[0], "N° EJ": "#", "N° poste EJ": "#" }],
            });

            await pipeline.run("chorus.xlsx");

            expect(mockTerritorySearch.execute).not.toHaveBeenCalled();
        });
    });

    describe("FilterAssos", () => {
        const DBOS = CHORUS_DBOS;

        it("filters entity when branch code is not accepted", async () => {
            const expected = [];
            // @ts-expect-error: test private method
            const actual = await pipeline.filterAssos([{ ...DBOS, codeBranche: "Z000" }]);
            expect(actual).toEqual(expected);
        });

        it("filters entity out when siret and ridetOrTahitiet equals #", async () => {
            const expected = [];
            // @ts-expect-error: test private method
            const actual = await pipeline.filterAssos([{ ...DBOS, siret: "#", ridetOrTahitiet: "#" }]);
            expect(actual).toEqual(expected);
        });

        it("filters entity out when siret does not belong to an association", async () => {
            jest.mocked(mockCheckIsAsso.execute).mockResolvedValue(false);
            const expected = [];
            // @ts-expect-error: test private method
            const actual = await pipeline.filterAssos([DBOS]);
            expect(actual).toEqual(expected);
        });

        it("filters entity out when ridetOrTahitiet does not belong to an association", async () => {
            jest.mocked(mockCheckIsAsso.execute).mockResolvedValue(false);
            const expected = [];
            // @ts-expect-error: test private method
            const actual = await pipeline.filterAssos([
                { ...DBOS[0], siret: "#", ridetOrTahitiet: DEFAULT_ASSOCIATION.ridet },
            ]);
            expect(actual).toEqual(expected);
        });

        // does not mock identifier-object EstablishmentIdentifier
        it("filters entity when idenfiers are not well formated", async () => {
            jest.mocked(mockCheckIsAsso.execute).mockResolvedValue(false);
            const expected = [];
            // @ts-expect-error: test private method
            const actual = await pipeline.filterAssos([{ ...DBOS, siret: "#", ridetOrTahitiet: "not-a-ridet" }]);
            expect(actual).toEqual(expected);
        });

        it("returns valide entities", async () => {
            const expected = DBOS;
            // @ts-expect-error: test private method
            const actual = await pipeline.filterAssos(DBOS);
            expect(actual).toEqual(expected);
        });
    });
});
