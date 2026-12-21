import AsyncUseCase from "../../@types/use-case/AsyncUseCase";
import { AssociationIdentifier, Rna, Siren } from "../../identifier-objects";
import { IdentifierError } from "../../domain/errors/IdentifierError";
import associationSearchAdapter, {
    AssociationSearchAdapter,
} from "../../adapters/outputs/db/association-search/association-search.adapter";
import { IdentifierNotHandledError } from "../../domain/errors/IdentifierNotHandledError";
import GetAssociationIdentifierFromApiAsso from "../../modules/providers/api-asso/use-cases/get-asso-identifiers-from-api-asso";
import { getIdentifiersFromApiAsso } from "../../modules/providers/api-asso/use-cases/api-asso.use-case.factory";
import rnaSirenAdapter, { RnaSirenAdapter } from "../../adapters/outputs/db/rna-siren/rna-siren.adapter";
import RnaSirenEntity from "../../entities/RnaSirenEntity";

/**
 * Association sometimes have a SIREN linked to multiple RNA, or vice-versa
 */
export class GetAssociationIdentifiers implements AsyncUseCase<string, AssociationIdentifier[]> {
    constructor(
        private adapter: AssociationSearchAdapter,
        private getFromApiAsso: GetAssociationIdentifierFromApiAsso,
        private rnaSirenAdapter: RnaSirenAdapter,
    ) {}

    async execute(input: string) {
        const identifier = AssociationIdentifier.buildIdentifierFromString(input);
        if (!identifier) throw new IdentifierError(input);

        if (identifier instanceof Rna || identifier instanceof Siren) {
            const result = await this.adapter.findByIdentifier(identifier);

            // ApiAsso is updated more frequently on Rna, and maybe Sirene too
            if (result.length === 0) {
                const apiAssoResult = await this.getFromApiAsso.execute(identifier);
                if (!apiAssoResult) return this.fromInput(identifier);
                await this.rnaSirenAdapter.insert(new RnaSirenEntity(apiAssoResult.rna, apiAssoResult.siren));
                return [apiAssoResult];
            }

            return result.map(association => {
                if (association.rna && association.siren)
                    return AssociationIdentifier.fromSirenAndRna(association.siren, association.rna);
                else if (association.rna) return AssociationIdentifier.fromRna(association.rna);
                return AssociationIdentifier.fromSiren(association.siren!);
            });
        } else throw new IdentifierNotHandledError(identifier);
    }

    private fromInput(identifier: Rna | Siren) {
        if (identifier instanceof Rna) return [AssociationIdentifier.fromRna(identifier)];
        else return [AssociationIdentifier.fromSiren(identifier)];
    }
}

const getAssociationIdentifiers = new GetAssociationIdentifiers(
    associationSearchAdapter,
    getIdentifiersFromApiAsso,
    rnaSirenAdapter,
);
export default getAssociationIdentifiers;
