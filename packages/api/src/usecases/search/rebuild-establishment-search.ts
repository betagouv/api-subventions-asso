import { keyBy } from "lodash";
import type AsyncUseCase from "../../@types/use-case/AsyncUseCase";
import establishmentSearchAdapter, {
    type EstablishmentSearchAdapter,
} from "../../adapters/outputs/db/establishment-search/establishment-search.adapter";
import establishmentSearchExercisesAdapter, {
    type EstablishmentSearchExercisesAdapter,
} from "../../adapters/outputs/db/establishment-search/establishment-search-exercises.adapter";
import chorusAdapter, { type ChorusAdapter } from "../../adapters/outputs/db/providers/chorus/chorus.adapter";
import { Siret } from "../../identifier-objects";
import { isValidExercise } from "./territory-search-codes";
import { readAnnualChorusFunding, toSearchFunding } from "./territory-search-funding";
import readEstablishmentMetadata, { type ReadEstablishmentMetadata } from "./read-establishment-metadata";

export class RebuildEstablishmentSearch implements AsyncUseCase<number, void> {
    constructor(
        private establishmentSearch: Pick<EstablishmentSearchAdapter, "upsertBatch" | "removePreviousBuild">,
        private exerciseCatalog: Pick<EstablishmentSearchExercisesAdapter, "find" | "start" | "finish">,
        private chorus: Pick<ChorusAdapter, "findSiretPaymentsOnExercise">,
        private readMetadata: Pick<ReadEstablishmentMetadata, "execute">,
    ) {}

    async execute(year: number) {
        if (!isValidExercise(year)) throw new Error("Exercice Chorus invalide.");

        const exercise = await this.exerciseCatalog.find(year);
        // Clear old results even if the last SIRET was removed
        if (!exercise) {
            const firstPayment = await this.chorus.findSiretPaymentsOnExercise(year).limit(1).next();
            if (!firstPayment) return;
        }

        const buildId = await this.exerciseCatalog.start(year);
        console.info(`Reconstruction establishment-search ${year} (${buildId})`);
        try {
            const fundingBySiret = await readAnnualChorusFunding(this.chorus.findSiretPaymentsOnExercise(year));
            const sirets = [...fundingBySiret.keys()];
            let indexedCount = 0;
            for await (const { batch, metadata } of this.readMetadata.execute(sirets)) {
                const bySiret = keyBy(metadata, "siret");
                const documents = batch.map(siret => ({
                    ...(bySiret[siret] ?? { siret, siren: Siret.getSiren(siret) }),
                    ...toSearchFunding(fundingBySiret.get(siret)!),
                    year,
                    buildId,
                }));
                await this.establishmentSearch.upsertBatch(documents);
                indexedCount += metadata.filter(establishment => establishment.name).length;
            }

            if (sirets.length && !indexedCount) {
                throw new Error("Aucun bénéficiaire rattaché au stock SIRENE/RNA.");
            }
            await this.establishmentSearch.removePreviousBuild(year, buildId);
            await this.exerciseCatalog.finish(year, buildId, "ready");
            console.info(`establishment-search ${year} : ${indexedCount} SIRET sur ${sirets.length} bénéficiaires.`);
        } catch (error) {
            await this.exerciseCatalog.finish(year, buildId, "failed");
            throw error;
        }
    }
}

export default new RebuildEstablishmentSearch(
    establishmentSearchAdapter,
    establishmentSearchExercisesAdapter,
    chorusAdapter,
    readEstablishmentMetadata,
);
