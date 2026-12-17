import fs from "fs";
import chorusService from "../../../modules/providers/chorus/chorus.service";
import ChorusCli from "./chorus.cli";
import paymentFlatChorusService from "../../../modules/payment-flat/payment-flat.chorus.service";
import { ChorusPipeline } from "../pipeline/import/chorus/chorus.pipeline";
import { UpdateFlatByExercise } from "../../../modules/providers/chorus/use-cases/update-flat-by-exercise";
import { ChorusUpload } from "../pipeline/upload/chorus/chorus.upload";
import DownloadFile from "../../../usecases/download-file";
import { S3Port } from "../../outputs/s3/s3.port";

jest.mock("fs");
const mockedFs = jest.mocked(fs);
jest.mock("../../../shared/helpers/CliHelper");
jest.mock("../../../modules/providers/chorus/chorus.service");
jest.mock("../../../modules/payment-flat/payment-flat.chorus.service");
jest.mock("../../../modules/notify/notify.service", () => ({ notify: jest.fn().mockResolvedValue(true) }));
jest.mock("../../../modules/data-log/dataLog.service", () => ({ addFromFile: jest.fn().mockResolvedValue(undefined) }));

describe("Chorus CLI", () => {
    const LOGGER = { push: jest.fn(), join: jest.fn() };

    const FILE_PATH = "../../file/path";
    const IMPORT_REPORT = { parsedCount: 100, importedCount: 80, errorCount: 20 };

    const mockUploader = jest.fn() as unknown as jest.Mocked<ChorusUpload>;
    const mockDownloader = jest.fn() as unknown as jest.Mocked<DownloadFile>;
    const mockS3 = jest.fn() as unknown as jest.Mocked<S3Port>;
    const mockChorusPipeline = { run: jest.fn() } as unknown as jest.Mocked<ChorusPipeline>;
    const mockUpdateFlatByExercise = { execute: jest.fn() } as unknown as jest.Mocked<UpdateFlatByExercise>;
    const rebuildEstablishmentSearch = { execute: jest.fn() };
    let controller: ChorusCli;

    beforeEach(() => {
        mockedFs.existsSync.mockReturnValue(true);
        mockedFs.writeFileSync.mockImplementation(jest.fn());
        mockChorusPipeline.run.mockResolvedValue(IMPORT_REPORT);
        controller = new ChorusCli(
            mockUploader,
            mockDownloader,
            mockS3,
            mockChorusPipeline,
            mockUpdateFlatByExercise,
            rebuildEstablishmentSearch,
        );
    });

    it("rebuilds the requested territory search exercise", async () => {
        await controller.rebuildTerritorySearch("2025");
        expect(rebuildEstablishmentSearch.execute).toHaveBeenCalledWith(2025);
    });

    describe("_parse()", () => {
        it("should throw error if file is not a string", () => {
            // @ts-expect-error: test protected method
            expect(() => controller._parse(undefined, LOGGER)).rejects.toThrow(
                new Error("Parse command need file args"),
            );
        });

        it("should throw error if file is not found", () => {
            mockedFs.existsSync.mockReturnValueOnce(false);
            // @ts-expect-error: test protected method
            expect(() => controller._parse(FILE_PATH, LOGGER)).rejects.toThrow(
                new Error(`File not found ${FILE_PATH}`),
            );
        });

        it("runs chorus import", async () => {
            // @ts-expect-error: test protected method
            await controller._parse(FILE_PATH, LOGGER);
            expect(mockChorusPipeline.run).toHaveBeenCalledWith(FILE_PATH, { withoutEuropeanData: false });
        });

        it("passes --no-fse option to chorus import", async () => {
            // @ts-expect-error: test protected method
            await controller._parse(FILE_PATH, LOGGER, "--no-fse");
            expect(mockChorusPipeline.run).toHaveBeenCalledWith(FILE_PATH, { withoutEuropeanData: true });
        });

        it("returns ImportReport from chorus import", async () => {
            // @ts-expect-error: test protected method
            const result = await controller._parse(FILE_PATH, LOGGER);
            expect(result).toEqual(IMPORT_REPORT);
        });
    });

    describe("syncFlatByExercise", () => {
        it("calls use case updateFlatByExercise", async () => {
            const YEAR = 2022;
            await controller.syncFlatByExercise(String(YEAR));
            expect(mockUpdateFlatByExercise.execute).toHaveBeenCalledWith(YEAR);
        });
    });

    describe("resetPaymentFlat", () => {
        it("calls old chorus service init", async () => {
            await controller.resetFlat();
            expect(paymentFlatChorusService.init).toHaveBeenCalled();
        });

        it("calls chorus init for european data", async () => {
            await controller.resetFlat();
            expect(chorusService.initFlat).toHaveBeenCalled();
        });
    });
});
