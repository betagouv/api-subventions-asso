import { groupBy, mapValues } from "lodash";
import type AsyncUseCase from "../../@types/use-case/AsyncUseCase";
import associationSearchAdapter from "../../adapters/outputs/db/association-search/association-search.adapter";
import establishmentSearchAdapter, {
    type EstablishmentSelection,
} from "../../adapters/outputs/db/establishment-search/establishment-search.adapter";
import type { EstablishmentSearchMetadata } from "../../adapters/outputs/db/establishment-search/establishment-search.dbo";
import geoAdapter from "../../adapters/outputs/db/providers/geo-api/geo.adapter";
import sireneEstablishmentAdapter from "../../adapters/outputs/db/sirene/sirene-establishment.adapter";
import { toEntity } from "../../adapters/outputs/db/sirene/sirene-establishment.mapper";
import type AssociationSearchEntity from "../../entities/AssociationSearchEntity";
import { tokenizeSearchText } from "./split-text-in-tokens";
import { getDepartmentCode, normalizeApeCode, sortDepartmentCodes } from "./territory-search-codes";

const BATCH_SIZE = 1000;

export class UpdateEstablishmentSearchMetadata implements AsyncUseCase<EstablishmentSelection, void> {
    async execute(selection: EstablishmentSelection) {
        const sirets = await establishmentSearchAdapter.findSirets(selection);
        for await (const { metadata } of readEstablishmentMetadata(sirets)) {
            await establishmentSearchAdapter.updateMetadata(metadata);
        }
    }
}

export default new UpdateEstablishmentSearchMetadata();

export async function* readEstablishmentMetadata(sirets: string[]) {
    if (!sirets.length) return;
    const departmentCodes = sortDepartmentCodes(await geoAdapter.getAllDepartmentCodes());
    if (!departmentCodes.length) throw new Error("Le référentiel géographique est vide.");

    for (let i = 0; i < sirets.length; i += BATCH_SIZE) {
        const batch = sirets.slice(i, i + BATCH_SIZE);
        yield { batch, metadata: await loadMetadata(batch, departmentCodes) };
    }
}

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

async function loadMetadata(sirets: string[], departmentCodes: string[]): Promise<EstablishmentSearchMetadata[]> {
    const establishments = await sireneEstablishmentAdapter.findBySirets(sirets);
    const sirens = [...new Set(establishments.map(establishment => establishment.siren))];
    const candidates = await associationSearchAdapter.findIdentitiesBySirens(sirens);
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
