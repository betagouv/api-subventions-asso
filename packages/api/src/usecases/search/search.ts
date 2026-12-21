import AsyncUseCase from "../../@types/use-case/AsyncUseCase";
import associationSearchAdapter from "../../adapters/outputs/db/association-search/association-search.adapter";
import { AssociationSearchPort } from "../../adapters/outputs/db/association-search/association-search.port";
import AssociationSearchEntity from "../../entities/AssociationSearchEntity";
import { AssociationIdentifier, EstablishmentIdentifier, Rna, Siren, Siret } from "../../identifier-objects";
import type { SearchLocation } from "./parse-search-location";

export interface SearchInput {
    value: string;
    location?: SearchLocation;
    nameOnly?: boolean;
}

export class Search implements AsyncUseCase<SearchInput, AssociationSearchEntity[]> {
    constructor(private associationPort: AssociationSearchPort) {}

    async execute(args: SearchInput) {
        let results: AssociationSearchEntity[] = [];

        let identifier =
            AssociationIdentifier.buildIdentifierFromString(args.value) ??
            EstablishmentIdentifier.buildIdentifierFromString(args.value);

        if (identifier instanceof Siret) identifier = identifier.toSiren();

        if (identifier instanceof Siren || identifier instanceof Rna) {
            // search by identifier
            const associations = await this.associationPort.findByIdentifier(identifier, args.location);
            if (associations.length > 0) return associations;
        } else if (!identifier) {
            // search by name/object
            results = await this.associationPort.findByText(args.value, {
                location: args.location,
                nameOnly: args.nameOnly,
            });
        } else {
            // other identifiers are not handled yet
            // silently fails
            results = [];
        }

        return results;
    }
}

const search = new Search(associationSearchAdapter);
export default search;
