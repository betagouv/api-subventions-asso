import MongoAdapter from "../MongoAdapter";
import SireneEstablishmentDto from "../../../inputs/pipeline/import/sirene-establishment/sirene-establishment.dto";
import { SireneEstablishmentDbo } from "./sirene-establishment.dbo";
import { SireneEstablishmentPort } from "./sirene-establishment.port";
import { Siren } from "../../../../identifier-objects";
import { EstablishmentEntity } from "../../../../domain/structures/establishments/EstablishmentEntity";
import { toEntity } from "./sirene-establishment.mapper";

export class SireneEstablishmentAdapter
    extends MongoAdapter<SireneEstablishmentDbo>
    implements SireneEstablishmentPort
{
    collectionName = "etablissement";

    public async createIndexes() {
        await this.collection.createIndex({ siret: 1 }, { unique: true });
        await this.collection.createIndex({ siren: 1 });
    }

    public async upsertMany(dtos: SireneEstablishmentDto[]) {
        if (!dtos.length) return 0;

        await this.collection.bulkWrite(
            dtos.map(dto => ({
                updateOne: {
                    filter: { siret: dto.siret },
                    update: { $set: dto },
                    upsert: true,
                },
            })),
            { ordered: false },
        );
        return dtos.length;
    }

    public async getAllBySiren(siren: Siren): Promise<EstablishmentEntity[]> {
        const dbos = await this.collection.find({ siren: siren.value }).toArray();
        if (!dbos) return [];
        return dbos.map(dbo => toEntity(dbo));
    }

    public findBySirets(sirets: string[]): Promise<SireneEstablishmentDbo[]> {
        return this.collection.find({ siret: { $in: sirets } }).toArray();
    }

    public getComputedFields(sirens: string[]) {
        return this.collection.aggregate<{
            siren: string;
            nbEstabs: number;
            postalCodes: string[];
            communeCodes: string[];
        }>([
            { $match: { siren: { $in: sirens } } },
            {
                $group: {
                    _id: "$siren",
                    nbEstabs: {
                        $sum: 1,
                    },
                    postalCodes: { $addToSet: "$codePostalEtablissement" },
                    communeCodes: { $addToSet: "$codeCommuneEtablissement" },
                },
            },
            {
                $project: {
                    _id: 0,
                    siren: "$_id",
                    nbEstabs: 1,
                    postalCodes: {
                        $filter: {
                            input: "$postalCodes",
                            as: "postalCode",
                            cond: { $ne: ["$$postalCode", null] },
                        },
                    },
                    communeCodes: {
                        $filter: {
                            input: "$communeCodes",
                            as: "communeCode",
                            cond: { $ne: ["$$communeCode", null] },
                        },
                    },
                },
            },
        ]);
    }
}

const sireneEstablishmentAdapter = new SireneEstablishmentAdapter();
export default sireneEstablishmentAdapter;
