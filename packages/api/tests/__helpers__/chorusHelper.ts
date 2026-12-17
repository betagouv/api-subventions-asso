import { SIRENE_ESTABLISHMENT_DTO } from "../../src/adapters/inputs/pipeline/import/sirene-establishment/sirene-establishment.fixture";
import { ASSOCIATION_SEARCH_DBOS } from "../../src/adapters/outputs/db/association-search/__fixtures__/association-search.fixture";
import geoAdapter from "../../src/adapters/outputs/db/providers/geo-api/geo.adapter";
import sireneEstablishmentAdapter from "../../src/adapters/outputs/db/sirene/sirene-establishment.adapter";
import db from "../../src/shared/MongoConnection";
import DEFAULT_ASSOCIATION from "../__fixtures__/association.fixture";

export async function seedChorusBeneficiary() {
    const { siren, siret, nic, rna } = DEFAULT_ASSOCIATION;
    await Promise.all([
        db.collection("association-search").insertOne({ ...ASSOCIATION_SEARCH_DBOS[0], siren, rna }),
        sireneEstablishmentAdapter.upsertMany([{ ...SIRENE_ESTABLISHMENT_DTO, siren, siret, nic }]),
        geoAdapter.insertMany([
            { departmentCode: "75", departmentName: "Paris", regionCode: "11", regionName: "Île-de-France" },
        ]),
    ]);
}
