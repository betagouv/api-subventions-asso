import type AsyncUseCase from "../../@types/use-case/AsyncUseCase";
import establishmentSearchAdapter, {
    type EstablishmentSearchAdapter,
    type EstablishmentSelection,
} from "../../adapters/outputs/db/establishment-search/establishment-search.adapter";
import readEstablishmentMetadata, { type ReadEstablishmentMetadata } from "./read-establishment-metadata";

export class UpdateEstablishmentSearchMetadata implements AsyncUseCase<EstablishmentSelection, void> {
    constructor(
        private establishmentSearch: Pick<EstablishmentSearchAdapter, "findSirets" | "updateMetadata">,
        private readMetadata: Pick<ReadEstablishmentMetadata, "execute">,
    ) {}

    async execute(selection: EstablishmentSelection) {
        const sirets = await this.establishmentSearch.findSirets(selection);
        for await (const { metadata } of this.readMetadata.execute(sirets)) {
            await this.establishmentSearch.updateMetadata(metadata);
        }
    }
}

export default new UpdateEstablishmentSearchMetadata(establishmentSearchAdapter, readEstablishmentMetadata);
