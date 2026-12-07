import { DuplicateIndexError } from "../../shared/errors/dbError/DuplicateIndexError";
import rnaSirenAdapter from "../../adapters/outputs/db/rna-siren/rna-siren.adapter";
import RnaSirenEntity from "../../entities/RnaSirenEntity";
import AssociationIdentifier from "../../identifier-objects/AssociationIdentifier";
import { FullAssociationIdentifier } from "../../identifier-objects/@types/StructureIdentifier";

export class RnaSirenService {
    async insert(entity: RnaSirenEntity) {
        try {
            await rnaSirenAdapter.insert(entity);
        } catch (e: unknown) {
            if (e instanceof DuplicateIndexError) return;
            throw e;
        }
    }

    // @TODO: only accept AssociationIdentifier and merge with insertManyAssociationIdentifier
    async insertMany(duos: RnaSirenEntity[]) {
        const entities = duos.map(({ rna, siren }) => new RnaSirenEntity(rna, siren));

        try {
            return rnaSirenAdapter.insertMany(entities);
        } catch (e: unknown) {
            if (e instanceof DuplicateIndexError) return;
            throw e;
        }
    }

    async insertManyAssociationIdentifer(identifiers: AssociationIdentifier[]) {
        const entities = identifiers
            .filter(
                (assoIdentifier): assoIdentifier is FullAssociationIdentifier =>
                    !!(assoIdentifier.rna && assoIdentifier.siren),
            )
            .map(assoIdentifier => new RnaSirenEntity(assoIdentifier.rna, assoIdentifier.siren));
        return this.insertMany(entities);
    }
}

const rnaSirenService = new RnaSirenService();

export default rnaSirenService;
