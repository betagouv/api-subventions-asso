import RnaSirenEntity from "../../entities/RnaSirenEntity";
import AssociationIdentifier from "../../identifier-objects/AssociationIdentifier";
import { FullAssociationIdentifier } from "../../identifier-objects/@types/StructureIdentifier";
import rnaSirenAdapter, { RnaSirenAdapter } from "../../adapters/outputs/db/rna-siren/rna-siren.adapter";

export class RnaSirenService {
    constructor(private adapter: RnaSirenAdapter) {}
    async insertManyAssociationIdentifer(identifiers: AssociationIdentifier[]) {
        const entities = identifiers
            .filter(
                (assoIdentifier): assoIdentifier is FullAssociationIdentifier =>
                    !!(assoIdentifier.rna && assoIdentifier.siren),
            )
            .map(assoIdentifier => new RnaSirenEntity(assoIdentifier.rna, assoIdentifier.siren));
        return this.adapter.insertMany(entities);
    }
}

const rnaSirenService = new RnaSirenService(rnaSirenAdapter);

export default rnaSirenService;
