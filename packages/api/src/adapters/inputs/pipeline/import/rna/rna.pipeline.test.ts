import { addMonths } from "../../../../../shared/helpers/DateHelper";
import { ASSOCIATION_SEARCH_DBOS } from "../../../../outputs/db/association-search/__fixtures__/association-search.fixture";
import { AssociationSearchAdapter } from "../../../../outputs/db/association-search/association-search.adapter";
import { DataLogPort } from "../../../../outputs/db/data-log/data-log.port";
import { RnaAdapter } from "../../../../outputs/db/rna/rna.adapter";
import { RNA_DBO } from "../../../../outputs/db/rna/rna.dbo.fixture";
import { ParquetParser } from "../../../parquet.parser";
import { RnaWaldecDto } from "./rna.dto";
import { RNA_WALDEC_DTO } from "./rna.dto.fixture";
import { RnaMapper } from "./rna.mapper";
import { RnaPipeline } from "./rna.pipeline";

async function* fakeParse(batches: RnaWaldecDto[][]) {
    for (const batch of batches) {
        yield batch;
    }
}

describe("RNA pipeline", () => {
    const FILE_PATH = "path/to/file";
    const IMPORT_DATE = (dtoDate => {
        const importDate = new Date(dtoDate);
        importDate.setDate(dtoDate.getDate() - 1);
        return importDate;
    })(new Date(RNA_WALDEC_DTO.maj_time)); // make filtering pass

    const BATCHES = [[RNA_WALDEC_DTO, RNA_WALDEC_DTO], [RNA_WALDEC_DTO]];
    const [association] = ASSOCIATION_SEARCH_DBOS;

    const parser = {
        parse: jest.fn().mockImplementation(() => fakeParse(BATCHES)),
    } as unknown as ParquetParser<RnaWaldecDto>;

    const mapper = {
        toDbo: jest.fn().mockImplementation(_dto => RNA_DBO),
        toAssociationSearch: jest.fn().mockReturnValue(association),
    } as unknown as jest.Mocked<RnaMapper>;

    const adapter = {
        insertMany: jest.fn().mockResolvedValue(undefined),
        upsertMany: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<RnaAdapter>;

    const searchAdapter = {
        upsertFromRna: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AssociationSearchAdapter>;

    const mockLogsAdapter = {
        getLastImportByProvider: jest.fn().mockResolvedValue(IMPORT_DATE),
    } as unknown as jest.Mocked<DataLogPort>;

    const updateMetadata = { execute: jest.fn() };
    let pipeline: RnaPipeline;

    beforeEach(() => {
        pipeline = new RnaPipeline(parser, mapper, adapter, searchAdapter, mockLogsAdapter, updateMetadata);
    });

    describe("run", () => {
        it("throws an error if sirene import has not been done before", async () => {
            // sirene import has not been done
            mockLogsAdapter.getLastImportByProvider.mockResolvedValueOnce(null);
            await expect(() => pipeline.run(FILE_PATH)).rejects.toThrow(
                "You must import data from Sirene Unité Légale before Rna",
            );
        });

        it("throws an error if sirene import has not been updated after last rna import date", async () => {
            // makes Sirene import date lower than Rna one's
            mockLogsAdapter.getLastImportByProvider.mockResolvedValueOnce(addMonths(IMPORT_DATE, -1));
            await expect(() => pipeline.run(FILE_PATH)).rejects.toThrow(
                "You must import data from Sirene Unité Légale before Rna",
            );
        });

        it("parses file from given filepath", async () => {
            await pipeline.run(FILE_PATH);

            expect(parser.parse).toHaveBeenCalledWith(FILE_PATH);
        });

        it("skips records unchanged since the last import", async () => {
            const unchanged = { ...RNA_WALDEC_DTO, maj_time: IMPORT_DATE.toISOString() };
            jest.mocked(parser.parse).mockReturnValueOnce(fakeParse([[unchanged, RNA_WALDEC_DTO]]));

            await pipeline.run(FILE_PATH);

            expect(mapper.toDbo.mock.calls).toEqual([[RNA_WALDEC_DTO]]);
        });

        it("transform dtos into dbos", async () => {
            await pipeline.run(FILE_PATH);

            expect(mapper.toDbo.mock.calls.flat()).toEqual(BATCHES.flat());
        });

        it("updates association-search collection", async () => {
            await pipeline.run(FILE_PATH);

            expect(searchAdapter.upsertFromRna.mock.calls.flat()).toEqual([[association, association], [association]]);
        });

        it("updates territory search by SIREN and RNA", async () => {
            const { siren, rna } = association;
            await pipeline.run(FILE_PATH);

            expect(updateMetadata.execute).toHaveBeenLastCalledWith({ sirens: [siren], rnas: [rna] });
        });

        it("persists only data that has been updated or added", async () => {
            await pipeline.run(FILE_PATH);

            expect(adapter.upsertMany.mock.calls.flat()).toEqual([[RNA_DBO, RNA_DBO], [RNA_DBO]]);
        });

        it("persists all data", async () => {
            // make sirene import ok
            mockLogsAdapter.getLastImportByProvider.mockResolvedValueOnce(IMPORT_DATE);
            // no rna import yet
            mockLogsAdapter.getLastImportByProvider.mockResolvedValueOnce(null);
            await pipeline.run(FILE_PATH);

            expect(adapter.insertMany.mock.calls.flat()).toEqual([[RNA_DBO, RNA_DBO], [RNA_DBO]]);
        });
    });
});
