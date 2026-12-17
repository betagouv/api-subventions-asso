import type { TerritorySearchResultDto } from "dto";
import request from "supertest";
import type { App } from "supertest/types";
import { createAndGetUserToken } from "../../../__helpers__/tokenHelper";
import { PAYMENT_FLAT_DBO } from "../../../../src/adapters/outputs/db/payment-flat/__fixtures__/payment-flat.fixture";
import chorusAdapter from "../../../../src/adapters/outputs/db/providers/chorus/chorus.adapter";
import { CHORUS_DBOS } from "../../../../src/adapters/outputs/db/providers/chorus/chorus.fixtures";
import geoAdapter from "../../../../src/adapters/outputs/db/providers/geo-api/geo.adapter";
import sireneEstablishmentAdapter from "../../../../src/adapters/outputs/db/sirene/sirene-establishment.adapter";
import { SIRENE_ESTABLISHMENT_DTO } from "../../../../src/adapters/inputs/pipeline/import/sirene-establishment/sirene-establishment.fixture";
import updateMetadata from "../../../../src/usecases/search/update-establishment-search-metadata";
import rebuild from "../../../../src/usecases/search/rebuild-establishment-search";
import exercisesAdapter from "../../../../src/adapters/outputs/db/establishment-search/establishment-search-exercises.adapter";
import mongoDB from "../../../../src/shared/MongoConnection";

type Query = Record<string, string | number | boolean>;

const g = global as unknown as { app: App };
const CURRENT_YEAR = new Date().getFullYear();
const REFERENCE_YEAR = CURRENT_YEAR - 1;
const PREVIOUS_YEAR = REFERENCE_YEAR - 1;
const SIREN = "123456789";
const PARIS = SIREN + "00012";
const FIRST_SECONDARY = SIREN + "00021";
const SECOND_SECONDARY = SIREN + "00030";
const AUDE = SIREN + "00048";
const AIN = SIREN + "00054";

function payment(siret: string, codeDomaineFonctionnel: string, montant: number, ej = "1234") {
    return { siret, codeDomaineFonctionnel, montant, ej };
}

async function rebuildWithPayments(year: number, payments: ReturnType<typeof payment>[]) {
    await mongoDB.collection("chorus").deleteMany({ exercice: year });
    await chorusAdapter.upsertMany(
        payments.map((fields, index) => ({
            ...CHORUS_DBOS[0],
            ...fields,
            exercice: year,
            numeroDemandePaiement: String(index),
        })),
    );
    await rebuild.execute(year);
}

describe("territory search", () => {
    it.each(["", "/exercises", "/programs", "/geography"])(
        "requires authentication on /search/establishments%s",
        async route => {
            await request(g.app).get(`/search/establishments${route}`).expect(401);
        },
    );
});

describe("authenticated territory search", () => {
    const associations = mongoDB.collection("association-search");
    const rna = "W123456789";
    const sireneName = "Cercle parisien";
    let token: string;

    function requestSearch(query: Query, route = "") {
        return request(g.app).get(`/search/establishments${route}`).query(query).set("x-access-token", token);
    }

    async function search(query: Query): Promise<TerritorySearchResultDto> {
        return (await requestSearch(query)).body;
    }

    beforeEach(async () => {
        token = await createAndGetUserToken();
        await geoAdapter.insertMany([
            { departmentCode: "75", departmentName: "Paris", regionCode: "11", regionName: "Île-de-France" },
            { departmentCode: "11", departmentName: "Aude", regionCode: "76", regionName: "Occitanie" },
            { departmentCode: "01", departmentName: "Ain", regionCode: "84", regionName: "Auvergne-Rhône-Alpes" },
        ]);
    });

    it("lists each region once even before the first Chorus import", async () => {
        await geoAdapter.insertMany([
            { departmentCode: "92", departmentName: "Hauts-de-Seine", regionCode: "11", regionName: "Île-de-France" },
        ]);
        const { body } = await requestSearch({}, "/geography");
        expect(body.regions.map(region => region.code).sort()).toEqual(["11", "76", "84"]);
    });

    it("returns 503 when the geographic catalog is empty", async () => {
        await geoAdapter.deleteAll();
        await requestSearch({}, "/geography").expect(503);
    });

    it.each([
        {},
        { postalCodes: "1000" },
        { regionCodes: "99" },
        { departmentCodes: "75", minPaidCents: 2, maxPaidCents: 1 },
        { departmentCodes: "75", apeCode: "9.312Z" },
    ])("rejects invalid criteria %j", async query => {
        await requestSearch(query).expect(400);
    });

    it("returns 503 if the default exercise is missing", async () => {
        await requestSearch({ departmentCodes: "75" }).expect(503);
    });

    describe("funded establishments", () => {
        const establishment = (siret: string, postalCode: string, communeCode: string, status = "A") => ({
            ...SIRENE_ESTABLISHMENT_DTO,
            siret,
            siren: SIREN,
            codePostalEtablissement: postalCode,
            codeCommuneEtablissement: communeCode,
            etatAdministratifEtablissement: status,
            activitePrincipaleEtablissement: "93.12Z",
        });

        beforeEach(async () => {
            await associations.insertOne({
                siren: SIREN,
                rna,
                names: { rna: "Association sportive" },
                object: "Activités pour enfants",
            });
            await sireneEstablishmentAdapter.upsertMany([
                establishment(PARIS, "75001", "75101"),
                establishment(FIRST_SECONDARY, "75002", "75102"),
                establishment(SECOND_SECONDARY, "75002", "75102"),
                establishment(AUDE, "11000", "11069", "F"),
                establishment(AIN, "01000", "01053"),
            ]);
            await rebuildWithPayments(PREVIOUS_YEAR, [payment(PARIS, "163-01", 3000)]);
            await rebuildWithPayments(REFERENCE_YEAR, [
                payment(PARIS, "0101-01", 2000, "#"),
                payment(PARIS, "0147-01", 10000),
                payment(FIRST_SECONDARY, "0163-01", 6000),
                payment(SECOND_SECONDARY, "0163-01", 6000),
                payment(AUDE, "0101-01", 9000),
                payment(AIN, "0147-01", 1000),
            ]);
        });

        it("lists published exercises in descending order", async () => {
            await requestSearch({}, "/exercises").expect(200, [{ year: REFERENCE_YEAR }, { year: PREVIOUS_YEAR }]);
        });

        it("defaults to last year even when the current year is published", async () => {
            await rebuildWithPayments(CURRENT_YEAR, [payment(PARIS, "0219-01", 3000)]);
            const result = await search({ departmentCodes: "75" });
            expect(result.referenceYear).toBe(REFERENCE_YEAR);
        });

        it("combines overlapping territories without duplicates or closed establishments", async () => {
            const result = await search({ postalCodes: "75001,01000", regionCodes: "11", departmentCodes: "11" });
            expect(result.resultats.map(row => row.siret)).toEqual([AIN, PARIS, FIRST_SECONDARY, SECOND_SECONDARY]);
        });

        it("distinguishes department 11 from region 11", async () => {
            const result = await search({ departmentCodes: "11", excludeClosed: false });
            expect(result.resultats.map(row => row.siret)).toEqual([AUDE]);
        });

        it("filters by annual total but shows only the selected program's payments", async () => {
            const result = await search({
                postalCodes: "75001",
                keyword: "activites enfants",
                apeCode: "9312z",
                programs: "101",
                minPaidCents: 1200000,
                maxPaidCents: 1200000,
            });
            expect(result.resultats).toMatchObject([{ siret: PARIS, amountPaid: 2000, engagementCount: null }]);
        });

        it.each<[Query, number]>([
            [{ postalCodes: "75002", minPaidCents: 1000000 }, 0],
            [{ postalCodes: "75001", apeCode: "94.99Z" }, 0],
            [{ postalCodes: "75001", programs: "163" }, 0],
            [{ postalCodes: "75001", programs: "163", year: PREVIOUS_YEAR }, 1],
        ])("applies %j per SIRET and year", async (query, total) => {
            const result = await search(query);
            expect(result.total).toBe(total);
        });

        it("lists the programs for the requested territory", async () => {
            const { body } = await requestSearch({ postalCodes: "75002" }, "/programs");
            expect(body.availablePrograms).toEqual([{ code: "163", label: "163" }]);
        });

        it("keeps all available programs on an empty page with a program filter", async () => {
            const result = await search({ postalCodes: "75001", programs: "101", page: 2 });
            expect(result).toMatchObject({
                total: 1,
                nbPages: 1,
                resultats: [],
                availablePrograms: [{ code: "101" }, { code: "147" }],
            });
        });

        it("nets payments per SIRET and counts each known engagement once", async () => {
            await rebuildWithPayments(REFERENCE_YEAR, [
                payment(PARIS, "0101-01", 100.15),
                payment(PARIS, "0147-01", 200),
                payment(PARIS, "0147-01", -50.05, "N/A"),
                payment(FIRST_SECONDARY, "0163-01", 6000),
                payment(FIRST_SECONDARY, "0163-01", -6000),
                payment(SECOND_SECONDARY, "0219-01", -50),
            ]);
            const result = await search({ departmentCodes: "75" });
            expect(result.resultats).toMatchObject([{ siret: PARIS, amountPaid: 250.1, engagementCount: 1 }]);
        });

        it("counts payments with invalid codes without listing them as programs", async () => {
            await rebuildWithPayments(REFERENCE_YEAR, [payment(PARIS, "#", 300), payment(PARIS, "01X3-01", 50)]);
            const result = await search({ departmentCodes: "75" });
            expect(result).toMatchObject({ resultats: [{ amountPaid: 350 }], availablePrograms: [] });
        });

        it("replaces obsolete SIRETs and programs after a correction", async () => {
            await rebuildWithPayments(REFERENCE_YEAR, [payment(FIRST_SECONDARY, "0219-01", 2000)]);
            const result = await search({ departmentCodes: "75" });
            expect(result).toMatchObject({
                resultats: [{ siret: FIRST_SECONDARY, amountPaid: 2000 }],
                availablePrograms: [{ code: "219" }],
            });
        });

        it("clears the last SIRET even if its flat payment remains", async () => {
            await mongoDB.collection("payments-flat").insertOne({
                ...PAYMENT_FLAT_DBO,
                exerciceBudgetaire: REFERENCE_YEAR,
                idEtablissementBeneficiaire: PARIS,
            });
            await mongoDB.collection("chorus").deleteMany({ exercice: REFERENCE_YEAR });
            await rebuild.execute(REFERENCE_YEAR);
            const result = await search({ departmentCodes: "75" });
            expect(result).toMatchObject({ total: 0, availablePrograms: [] });
        });

        it("recovers Chorus payments when SIRENE imports the establishment later", async () => {
            const siret = SIREN + "00063";
            await rebuildWithPayments(REFERENCE_YEAR, [payment(PARIS, "0101-01", 100), payment(siret, "0147-01", 200)]);
            await sireneEstablishmentAdapter.upsertMany([establishment(siret, "75003", "75103")]);
            await updateMetadata.execute({ sirets: [siret] });

            const result = await search({ postalCodes: "75003" });
            expect(result.resultats).toMatchObject([{ siret, amountPaid: 200 }]);
        });

        it("applies the current SIRENE status to past exercises", async () => {
            await sireneEstablishmentAdapter.upsertMany([establishment(PARIS, "75001", "75101", "F")]);
            await updateMetadata.execute({ sirets: [PARIS] });
            const result = await search({ postalCodes: "75001", year: PREVIOUS_YEAR });
            expect(result.total).toBe(0);
        });

        it.each(["natation", "parisien"])("finds updated names by %s on a past exercise", async keyword => {
            await associations.updateOne({ rna }, { $set: { names: { rna: "Club de natation", sirene: sireneName } } });
            await updateMetadata.execute({ sirens: [], rnas: [rna] });
            const result = await search({ postalCodes: "75001", keyword, year: PREVIOUS_YEAR });
            expect(result.resultats).toMatchObject([{ name: "Club de natation", amountPaid: 3000 }]);
        });

        it.each(["sportive", "parisien", "enfants"])("finds separate RNA and SIRENE records by %s", async keyword => {
            await associations.insertOne({ siren: SIREN, names: { sirene: sireneName } });
            await rebuild.execute(REFERENCE_YEAR);
            const result = await search({ postalCodes: "75001", keyword });
            expect(result.resultats).toMatchObject([{ name: "Association sportive", rna }]);
        });

        it("uses the SIRENE name when there is no RNA", async () => {
            await associations.replaceOne({ rna }, { siren: SIREN, names: { sirene: sireneName } });
            await rebuild.execute(REFERENCE_YEAR);
            const result = await search({ postalCodes: "75001", keyword: "parisien" });
            expect(result.resultats).toMatchObject([{ name: sireneName, rna: null }]);
        });

        it("uses the SIRENE name when two RNAs share a SIREN", async () => {
            await associations.insertOne({
                siren: SIREN,
                rna: "W123456780",
                names: { rna: "Club de natation", sirene: sireneName },
            });
            await updateMetadata.execute({ sirens: [SIREN] });
            const result = await search({ postalCodes: "75001", keyword: "parisien" });
            expect(result.resultats).toMatchObject([{ name: sireneName, rna: null, amountPaid: 12000 }]);
        });

        it("hides ambiguous matches without a SIRENE name", async () => {
            await associations.insertOne({ siren: SIREN, rna: "W123456780", names: { rna: "Club de natation" } });
            await updateMetadata.execute({ sirens: [SIREN] });
            const result = await search({ postalCodes: "75001" });
            expect(result).toMatchObject({ total: 0, availablePrograms: [] });
        });

        it("rejects a rebuild when no beneficiary can be identified", async () => {
            await associations.deleteMany({});
            await expect(rebuild.execute(REFERENCE_YEAR)).rejects.toThrow("Aucun bénéficiaire rattaché");
        });

        it("rejects a second rebuild of the same exercise", async () => {
            await exercisesAdapter.start(REFERENCE_YEAR);
            await expect(rebuild.execute(REFERENCE_YEAR)).rejects.toThrow("déjà en cours");
        });

        it("can rebuild a failed exercise", async () => {
            const buildId = await exercisesAdapter.start(REFERENCE_YEAR);
            await exercisesAdapter.finish(REFERENCE_YEAR, buildId, "failed");
            await rebuild.execute(REFERENCE_YEAR);
            await requestSearch({ departmentCodes: "75" }).expect(200);
        });

        it.each(["", "/programs"])("returns 503 during a rebuild on /search/establishments%s", async route => {
            await exercisesAdapter.start(REFERENCE_YEAR);
            await requestSearch({ departmentCodes: "75" }, route).expect(503);
        });
    });
});
