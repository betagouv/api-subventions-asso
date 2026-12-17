import type { Filter } from "mongodb";
import MongoAdapter from "../MongoAdapter";
import type {
    EstablishmentSearchDbo,
    EstablishmentSearchMetadata,
    FundedEstablishment,
} from "./establishment-search.dbo";

export type EstablishmentSelection = { sirets: string[] } | { sirens: string[]; rnas?: string[] };

export interface EstablishmentSearchFilters {
    year: number;
    buildId: string;
    postalCodes: string[];
    departmentCodes: string[];
    tokens?: string[];
    apeCode: string | null;
    excludeClosed: boolean;
    minPaidCents?: number;
    maxPaidCents?: number;
}

export class EstablishmentSearchAdapter extends MongoAdapter<FundedEstablishment> {
    collectionName = "establishment-search";

    async createIndexes() {
        await this.collection.createIndex({ year: 1, siret: 1 }, { unique: true });
        await this.collection.createIndex({ year: 1, "address.postalCode": 1 });
        await this.collection.createIndex({ year: 1, departmentCode: 1 });
        await this.collection.createIndex({ siret: 1 });
        await this.collection.createIndex({ siren: 1 });
        await this.collection.createIndex({ rna: 1 });
    }

    async upsertBatch(documents: FundedEstablishment[]) {
        if (!documents.length) return;
        await this.collection.bulkWrite(
            documents.map(document => ({
                replaceOne: {
                    filter: { year: document.year, siret: document.siret },
                    replacement: document,
                    upsert: true,
                },
            })),
            { ordered: false },
        );
    }

    async removePreviousBuild(year: number, buildId: string) {
        await this.collection.deleteMany({ year, buildId: { $ne: buildId } });
    }

    findSirets(selection: EstablishmentSelection) {
        const filter =
            "sirets" in selection
                ? { siret: { $in: selection.sirets } }
                : { $or: [{ siren: { $in: selection.sirens } }, { rna: { $in: selection.rnas ?? [] } }] };

        return this.collection.distinct("siret", filter);
    }

    async updateMetadata(documents: EstablishmentSearchMetadata[]) {
        if (!documents.length) return;
        await this.collection.bulkWrite(
            documents.map(document => ({
                updateMany: {
                    filter: { siret: document.siret },
                    update: { $set: document },
                },
            })),
            { ordered: false },
        );
    }

    async search(filters: EstablishmentSearchFilters, programs: string[], page: number, pageSize: number) {
        const filter = this.scope(filters);
        if (programs.length) filter["statePrograms.code"] = { $in: programs };
        const [documents, total] = await Promise.all([
            this.collection
                .find<EstablishmentSearchDbo>(filter)
                .sort({ "address.postalCode": 1, name: 1, siret: 1 })
                .skip((page - 1) * pageSize)
                .limit(pageSize)
                .toArray(),
            this.collection.countDocuments(filter),
        ]);
        return { documents, total };
    }

    async findProgramCodes(filters: EstablishmentSearchFilters) {
        const codes = await this.collection.distinct("statePrograms.code", this.scope(filters));
        return codes.filter((code): code is string => typeof code === "string");
    }

    private scope(filters: EstablishmentSearchFilters): Filter<FundedEstablishment> {
        const { year, buildId, postalCodes, departmentCodes, tokens, apeCode, minPaidCents, maxPaidCents } = filters;
        const geography: Filter<FundedEstablishment>[] = [];
        if (postalCodes.length) geography.push({ "address.postalCode": { $in: postalCodes } });
        if (departmentCodes.length) geography.push({ departmentCode: { $in: departmentCodes } });

        const matches: Filter<FundedEstablishment>[] = [{ year, buildId, name: { $gt: "" } }, { $or: geography }];
        if (tokens) matches.push({ $or: [{ nameTokens: { $all: tokens } }, { objectTokens: { $all: tokens } }] });
        if (apeCode) matches.push({ apeCode });
        if (filters.excludeClosed) matches.push({ administrativeStatus: { $ne: "F" } });
        matches.push({
            statePaidCents: {
                $gt: 0,
                ...(minPaidCents !== undefined && { $gte: minPaidCents }),
                ...(maxPaidCents !== undefined && { $lte: maxPaidCents }),
            },
        });
        return { $and: matches };
    }
}

export default new EstablishmentSearchAdapter();
