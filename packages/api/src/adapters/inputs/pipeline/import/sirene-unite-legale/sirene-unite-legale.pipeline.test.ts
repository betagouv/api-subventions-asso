import { ParquetRow } from "../../../parquet.parser";
import { SireneUniteLegalePipeline } from "./sirene-unite-legale.pipeline";
import { SIRENE_UNITE_LEGALE_DTOS } from "./__fixtures__/sirene-unite-legale.dto.fixture";
import SireneUniteLegaleDto from "./SireneUniteLegaleDto";
import { DataLogPort } from "../../../../outputs/db/data-log/data-log.port";
import { addMonths } from "../../../../../shared/helpers/DateHelper";
import { SireneUniteLegaleMapper } from "./sirene-unite-legale.mapper";

async function* fakeParse(batches: ParquetRow<SireneUniteLegaleDto>[][]) {
    for (const batch of batches) yield batch;
}

function createPipeline(batches: ParquetRow<SireneUniteLegaleDto>[][]) {
    const parser = { parse: jest.fn().mockImplementation(() => fakeParse(batches)) };
    const mapper = {
        toAssociationSearch: jest.fn(),
        toDbo: jest.fn(dto => dto),
    } as unknown as jest.Mocked<SireneUniteLegaleMapper>;
    const updateMetadata = { execute: jest.fn() };
    const sirenePort = { upsertMany: jest.fn().mockResolvedValue(undefined) };
    const searchPort = { upsertFromSirene: jest.fn().mockResolvedValue(undefined) };
    const entrepriseService = { insertManyEntrepriseSiren: jest.fn().mockResolvedValue(undefined) };
    const logPort = {
        getLastImportByProvider: jest
            .fn()
            .mockResolvedValue(addMonths(SIRENE_UNITE_LEGALE_DTOS[0].dateDernierTraitementUniteLegale, -1)),
    } as unknown as jest.Mocked<DataLogPort>;

    return {
        parser,
        updateMetadata,
        sirenePort,
        searchPort,
        entrepriseService,
        pipeline: new SireneUniteLegalePipeline(
            parser as never,
            mapper,
            sirenePort as never,
            searchPort as never,
            entrepriseService as never,
            logPort,
            updateMetadata,
        ),
    };
}

describe("SireneUniteLegalePipeline", () => {
    const FILE_PATH = "file.parquet";

    describe("run", () => {
        it("parses the given file", async () => {
            const { parser, pipeline } = createPipeline([[{ ...SIRENE_UNITE_LEGALE_DTOS[0] }]]);

            await pipeline.run(FILE_PATH);

            expect(parser.parse).toHaveBeenCalledWith(FILE_PATH);
        });

        it("filters importable dtos", async () => {
            const BATCHES = [SIRENE_UNITE_LEGALE_DTOS];

            const { pipeline } = createPipeline(BATCHES);

            const mockIsImportable = jest
                // @ts-expect-error: mock private method
                .spyOn(pipeline, "isImportable")
                // @ts-expect-error: mock private method
                .mockReturnValue(true)
                .mockReturnValueOnce(false);

            await pipeline.run(FILE_PATH);
            expect(mockIsImportable.mock.calls.flat()).toEqual(BATCHES[0]);
        });

        it("splits associations and companies", async () => {
            const BATCHES = [SIRENE_UNITE_LEGALE_DTOS];

            const { pipeline } = createPipeline(BATCHES);

            jest
                // @ts-expect-error: mock private method
                .spyOn(pipeline, "isImportable")
                // @ts-expect-error: mock private method
                .mockReturnValue(true)
                .mockReturnValueOnce(false);

            const mockIsAssociation = jest
                // @ts-expect-error: mock private method
                .spyOn(pipeline, "isAssociation")
                // @ts-expect-error: mock private method
                .mockReturnValue(true)
                .mockReturnValueOnce(true)
                .mockReturnValueOnce(false);

            await pipeline.run(FILE_PATH);

            // slice the first one as defined "not importable"
            expect(mockIsAssociation.mock.calls.flat()).toEqual(BATCHES[0].slice(1));
        });

        it("saves associations", async () => {
            const BATCHES = [SIRENE_UNITE_LEGALE_DTOS];

            const { pipeline } = createPipeline(BATCHES);

            jest
                // @ts-expect-error: mock private method
                .spyOn(pipeline, "isImportable")
                // @ts-expect-error: mock private method
                .mockReturnValue(true)
                .mockReturnValueOnce(false);

            jest
                // @ts-expect-error: mock private method
                .spyOn(pipeline, "isAssociation")
                // @ts-expect-error: mock private method
                .mockReturnValue(true)
                .mockReturnValueOnce(true)
                .mockReturnValueOnce(false);

            const mockSaveAssociation = jest
                // @ts-expect-error: mock private method
                .spyOn(pipeline, "saveAssociations")
                // @ts-expect-error: mock private method
                .mockResolvedValue();

            await pipeline.run(FILE_PATH);

            const IMPORTABLES = BATCHES[0].slice(1);
            IMPORTABLES.splice(1, 1); // remove company

            expect(mockSaveAssociation).toHaveBeenCalledWith(IMPORTABLES);
        });

        it("saves establishments", async () => {
            const BATCHES = [SIRENE_UNITE_LEGALE_DTOS];

            const { pipeline } = createPipeline(BATCHES);

            jest
                // @ts-expect-error: mock private method
                .spyOn(pipeline, "isImportable")
                // @ts-expect-error: mock private method
                .mockReturnValue(true)
                .mockReturnValueOnce(false);

            jest
                // @ts-expect-error: mock private method
                .spyOn(pipeline, "isAssociation")
                // @ts-expect-error: mock private method
                .mockReturnValue(true)
                .mockReturnValueOnce(true)
                .mockReturnValueOnce(false);

            jest
                // @ts-expect-error: mock private method
                .spyOn(pipeline, "saveAssociations")
                // @ts-expect-error: mock private method
                .mockResolvedValue();

            const mockSaveEntreprises = jest
                // @ts-expect-error: mock private method
                .spyOn(pipeline, "saveEntreprises")
                // @ts-expect-error: mock private method
                .mockResolvedValue();

            await pipeline.run(FILE_PATH);

            expect(mockSaveEntreprises).toHaveBeenCalledWith(BATCHES[0].slice(1).slice(1, 2));
        });

        it("updates territory search by SIREN", async () => {
            const [association] = SIRENE_UNITE_LEGALE_DTOS;
            const { updateMetadata, pipeline } = createPipeline([[association]]);

            await pipeline.run(FILE_PATH);

            expect(updateMetadata.execute).toHaveBeenCalledWith({ sirens: [association.siren] });
        });

        it("persists every parquet batch", async () => {
            const { sirenePort, searchPort, pipeline } = createPipeline([
                [SIRENE_UNITE_LEGALE_DTOS[0]],
                [SIRENE_UNITE_LEGALE_DTOS[1]],
            ]);

            await pipeline.run(FILE_PATH);

            const actual = {
                sireneBatchSizes: sirenePort.upsertMany.mock.calls.map(([batch]) => batch.length),
                nameBatchSizes: searchPort.upsertFromSirene.mock.calls.map(([batch]) => batch.length),
            };

            expect(actual).toEqual({ sireneBatchSizes: [1, 1], nameBatchSizes: [1, 1] });
        });

        it("returns the import report", async () => {
            const { pipeline } = createPipeline([
                [
                    SIRENE_UNITE_LEGALE_DTOS[0],
                    SIRENE_UNITE_LEGALE_DTOS[2],
                    SIRENE_UNITE_LEGALE_DTOS[3],
                    { ...SIRENE_UNITE_LEGALE_DTOS[0], siren: "invalid" },
                ],
            ]);

            const actual = await pipeline.run(FILE_PATH);

            expect(actual).toEqual({ parsedCount: 4, importedCount: 2, errorCount: 0 });
        });
    });
});
