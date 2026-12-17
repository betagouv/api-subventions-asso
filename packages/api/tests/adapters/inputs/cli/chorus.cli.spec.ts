import ChorusCli from "../../../../src/adapters/inputs/cli/chorus.cli";
import path from "path";
import exercisesAdapter from "../../../../src/adapters/outputs/db/establishment-search/establishment-search-exercises.adapter";
import chorusAdapter from "../../../../src/adapters/outputs/db/providers/chorus/chorus.adapter";
import paymentFlatAdapter from "../../../../src/adapters/outputs/db/payment-flat/payment-flat.adapter";
import uniteLegaleEntrepriseAdapter from "../../../../src/adapters/outputs/db/unite-legale-entreprise/unite-legale-entreprise.adapter";
import apiAssoService from "../../../../src/modules/providers/api-asso/api-asso.service";
import { AssociationWithProviderValues } from "dto";
import { LEGAL_CATEGORIES_ACCEPTED } from "../../../../src/shared/LegalCategoriesAccepted";
import Siren from "../../../../src/identifier-objects/Siren";
import stateBudgetProgramAdapter from "../../../../src/adapters/outputs/db/state-budget-program/state-budget-program.adapter";
import chorusFseAdapter from "../../../../src/adapters/outputs/db/providers/chorus/chorus-fse.adapter";
import dataLogAdapter from "../../../../src/adapters/outputs/db/data-log/data-log.adapter";
import { toArray } from "../../../__helpers__/ayncIterableHelper";
import { PROGRAMS } from "../../outputs/db/__fixtures__/state-budget-program.fixtures";
import chorusPipeline from "../../../../src/adapters/inputs/pipeline/import/chorus/chorus.pipeline";
import rebuildEstablishmentSearch from "../../../../src/usecases/search/rebuild-establishment-search";
import updateFlatByExercise from "../../../../src/modules/providers/chorus/use-cases/update-flat-by-exercise";
import { seedChorusBeneficiary } from "../../../__helpers__/chorusHelper";
import DEFAULT_ASSOCIATION from "../../../__fixtures__/association.fixture";
import db from "../../../../src/shared/MongoConnection";
import chorusUpload from "../../../../src/adapters/inputs/pipeline/upload/chorus/chorus.upload";
import DownloadFile from "../../../../src/usecases/download-file";
import { providersS3Adapter } from "../../../../src/adapters/outputs/s3/s3.adapter";
import { CHORUS_DBOS, CHORUS_FSE_DBOS } from "../../../../src/adapters/outputs/db/providers/chorus/chorus.fixtures";

describe("ChorusCli", () => {
    // it contains :
    // - 5 associations document with specificities : 2 with wrong siret, 2 linked (resulting in a merge in paymentFlat)
    // - 1 fondation document => filtered out
    // - 1 company document => filtered out
    const FILE_PATH = path.resolve(__dirname, "../__fixtures__/new-chorus-export.xlsx");

    const EXPORT_DATE = "2023-12-06";

    let controller: ChorusCli;

    beforeEach(async () => {
        controller = new ChorusCli(
            chorusUpload,
            new DownloadFile(providersS3Adapter),
            providersS3Adapter,
            chorusPipeline,
            updateFlatByExercise,
            rebuildEstablishmentSearch,
        );

        await Promise.all([
            stateBudgetProgramAdapter.replace(PROGRAMS),
            seedChorusBeneficiary(),
            // make siren 30000000 belong to an entreprise
            uniteLegaleEntrepriseAdapter.insertMany([{ siren: new Siren("300000000") }]),
        ]);
    });

    it("rebuilds territory search from stored Chorus payments", async () => {
        await chorusAdapter.upsertMany([CHORUS_DBOS[0]]);

        await controller.rebuildTerritorySearch("2023");

        expect(await exercisesAdapter.find(2023)).toMatchObject({ status: "ready" });
    });

    describe("_parse()", () => {
        beforeAll(async () => {
            jest.spyOn(apiAssoService, "findAssociationBySiren").mockImplementation((siren: Siren) => {
                if (["200000000"].includes(siren.value))
                    // one for chorus and chorus FSE
                    return Promise.resolve({
                        categorie_juridique: [{ value: LEGAL_CATEGORIES_ACCEPTED[0] }],
                    } as AssociationWithProviderValues);
                else
                    return Promise.resolve({
                        categorie_juridique: [{ value: "random categorie juridique" }],
                    } as AssociationWithProviderValues);
            });
        });

        it("includes new programs when importing the same exercise again", async () => {
            await controller.parse(FILE_PATH, EXPORT_DATE);
            await chorusAdapter.upsertMany([{ ...CHORUS_DBOS[0], exercice: 2024 }]);

            await controller.parse(FILE_PATH, EXPORT_DATE);

            const programs = await db
                .collection("establishment-search")
                .distinct("statePrograms.code", { year: 2024, siret: DEFAULT_ASSOCIATION.siret });
            expect(programs.sort()).toEqual(["101", "1111"]);
        });

        it("should save association but not companies' payments", async () => {
            const filePath = FILE_PATH;
            await controller.parse(filePath, EXPORT_DATE);
            const actual = await db
                .collection("chorus")
                .find({}, { projection: { _id: 0 } })
                .toArray();
            expect(actual.map(document => ({ ...document, updateDate: expect.any(Date) }))).toMatchSnapshot();
        });

        // rerun above test twice
        it("should not save duplicates", async () => {
            await chorusAdapter.createIndexes();
            const filePath = FILE_PATH;
            await controller.parse(filePath, EXPORT_DATE);
            await controller.parse(filePath, EXPORT_DATE);
            const actual = await db
                .collection("chorus")
                .find({}, { projection: { _id: 0 } })
                .toArray();
            expect(actual.map(document => ({ ...document, updateDate: expect.any(Date) }))).toMatchSnapshot();
        });

        it("should register new import", async () => {
            const filePath = FILE_PATH;
            await controller.parse(filePath, EXPORT_DATE);
            const actual = await dataLogAdapter.findAll();
            expect(actual?.[0]).toMatchObject({
                editionDate: new Date(EXPORT_DATE),
                fileName: "new-chorus-export.xlsx",
                integrationDate: expect.any(Date),
                providerId: "chorus",
            });
        });

        it("saves european chorus data", async () => {
            const filePath = FILE_PATH;
            await controller.parse(filePath, EXPORT_DATE);
            const actual = await toArray(chorusFseAdapter.getIterableFindAll());
            expect(actual.map(entity => ({ ...entity, updateDate: expect.any(Date) }))).toMatchSnapshot();
        });

        it("syncs payment flat with european data", async () => {
            const filePath = FILE_PATH;
            await controller.parse(filePath, EXPORT_DATE);
            const actual = await paymentFlatAdapter.findByProvider("chorus-fse");
            expect(actual.map(dbo => ({ ...dbo, updateDate: expect.any(Date) }))).toMatchSnapshot();
        });

        it("saves in paymentFlat", async () => {
            const filePath = FILE_PATH;
            await controller.parse(filePath, EXPORT_DATE);
            const payments = await paymentFlatAdapter.findByProvider("chorus");
            // snapshot only 2 payments when we got 3 chorus documents
            // it merges 2 payments sharing the same uniqueId
            expect(payments.map(payment => ({ ...payment, updateDate: expect.any(Date) }))).toMatchSnapshot();
        });
    });

    describe("resyncPaymentFlatByExercise", () => {
        it("add payments flat for exercice", async () => {
            await chorusAdapter.upsertMany(
                CHORUS_DBOS.map(dbo => ({
                    ...dbo,
                    exercice: 2025,
                })),
            );
            await chorusFseAdapter.upsertMany(CHORUS_FSE_DBOS.map(dbo => ({ ...dbo, exercice: 2025 })));

            await controller.syncFlatByExercise("2025");
            const actual = await paymentFlatAdapter.findAll();
            expect(actual).toMatchSnapshot();
        });
    });

    describe("resetPaymentFlat", () => {
        it("add payments flat", async () => {
            await chorusAdapter.upsertMany([
                ...CHORUS_DBOS.map(entity => ({
                    ...entity,
                    exercice: 2024,
                })),
                ...CHORUS_DBOS.map(entity => ({
                    ...entity,
                    exercice: 2025,
                })),
            ]);
            await chorusFseAdapter.upsertMany(CHORUS_FSE_DBOS);
            await controller.resetFlat();
            const actual = await paymentFlatAdapter.findAll();
            expect(actual).toMatchSnapshot();
        });
    });
});
