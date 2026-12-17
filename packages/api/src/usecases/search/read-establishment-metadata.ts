import { groupBy, mapValues } from "lodash";
import type UseCase from "../../@types/use-case/UseCase";
import associationSearchAdapter, {
    type AssociationSearchAdapter,
} from "../../adapters/outputs/db/association-search/association-search.adapter";
import type { EstablishmentSearchMetadata } from "../../adapters/outputs/db/establishment-search/establishment-search.dbo";
import geoAdapter from "../../adapters/outputs/db/providers/geo-api/geo.adapter";
import type { GeoApiPort } from "../../adapters/outputs/db/providers/geo-api/geo.port";
import sireneEstablishmentAdapter, {
    type SireneEstablishmentAdapter,
} from "../../adapters/outputs/db/sirene/sirene-establishment.adapter";
import { toEntity } from "../../adapters/outputs/db/sirene/sirene-establishment.mapper";
import type AssociationSearchEntity from "../../entities/AssociationSearchEntity";
import { tokenizeSearchText } from "./split-text-in-tokens";
import { getDepartmentCode, normalizeApeCode, sortDepartmentCodes } from "./territory-search-codes";

const BATCH_SIZE = 1000;

type MetadataBatch = { batch: string[]; metadata: EstablishmentSearchMetadata[] };

function resolveAssociationIdentity(candidates: AssociationSearchEntity[]) {
    const byRna = new Map<string, AssociationSearchEntity>();
    const sireneNames = new Set<string>();
    for (const candidate of candidates) {
        if (candidate.rna) byRna.set(candidate.rna.value, candidate);
        const sireneName = candidate.names?.sirene?.trim();
        if (sireneName) sireneNames.add(sireneName);
    }

    const [association] = byRna.size === 1 ? byRna.values() : [];
    const [sireneName] = sireneNames.size === 1 ? sireneNames : [];
    const name = (association?.names && association.name?.trim()) || sireneName || "";
    return {
        name,
        rna: association?.rna?.value ?? null,
        nameTokens: tokenizeSearchText([name, sireneName].join(" ")),
        objectTokens: tokenizeSearchText(association?.object ?? ""),
    };
}

export class ReadEstablishmentMetadata implements UseCase<string[], AsyncIterable<MetadataBatch>> {
    constructor(
        private establishments: Pick<SireneEstablishmentAdapter, "findBySirets">,
        private associations: Pick<AssociationSearchAdapter, "findIdentitiesBySirens">,
        private geo: Pick<GeoApiPort, "getAllDepartmentCodes">,
    ) {}

    async *execute(sirets: string[]): AsyncIterable<MetadataBatch> {
        if (!sirets.length) return;
        const departmentCodes = sortDepartmentCodes(await this.geo.getAllDepartmentCodes());
        if (!departmentCodes.length) throw new Error("Le référentiel géographique est vide.");

        for (let i = 0; i < sirets.length; i += BATCH_SIZE) {
            const batch = sirets.slice(i, i + BATCH_SIZE);
            yield { batch, metadata: await this.loadMetadata(batch, departmentCodes) };
        }
    }

    private async loadMetadata(sirets: string[], departmentCodes: string[]): Promise<EstablishmentSearchMetadata[]> {
        const establishments = await this.establishments.findBySirets(sirets);
        const sirens = [...new Set(establishments.map(establishment => establishment.siren))];
        const candidates = await this.associations.findIdentitiesBySirens(sirens);
        const bySiren = groupBy(candidates, candidate => candidate.siren?.value);
        const identities = mapValues(bySiren, resolveAssociationIdentity);

        return establishments.map(establishment => {
            const { address } = toEntity(establishment);
            return {
                siret: establishment.siret,
                siren: establishment.siren,
                ...(identities[establishment.siren] ?? resolveAssociationIdentity([])),
                address: { ...address, postalCode: address.postalCode?.trim() || null },
                isHeadOffice: establishment.etablissementSiege,
                departmentCode: getDepartmentCode(establishment.codeCommuneEtablissement, departmentCodes),
                apeCode: normalizeApeCode(establishment.activitePrincipaleEtablissement),
                administrativeStatus: establishment.etatAdministratifEtablissement?.trim().toUpperCase() || null,
            };
        });
    }
}

export default new ReadEstablishmentMetadata(sireneEstablishmentAdapter, associationSearchAdapter, geoAdapter);
