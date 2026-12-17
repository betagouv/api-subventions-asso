import { keyBy } from "lodash";
import type AsyncUseCase from "../../@types/use-case/AsyncUseCase";
import establishmentSearchAdapter from "../../adapters/outputs/db/establishment-search/establishment-search.adapter";
import establishmentSearchExercisesAdapter from "../../adapters/outputs/db/establishment-search/establishment-search-exercises.adapter";
import chorusAdapter from "../../adapters/outputs/db/providers/chorus/chorus.adapter";
import { Siret } from "../../identifier-objects";
import { isValidExercise } from "./territory-search-codes";
import { readAnnualChorusFunding, toSearchFunding } from "./territory-search-funding";
import { readEstablishmentMetadata } from "./update-establishment-search-metadata";

export class RebuildEstablishmentSearch implements AsyncUseCase<number, void> {
    async execute(year: number) {
        if (!isValidExercise(year)) throw new Error("Exercice Chorus invalide.");

        const exercise = await establishmentSearchExercisesAdapter.find(year);
        // Clear old results even if the last SIRET was removed
        if (!exercise) {
            const firstPayment = await chorusAdapter.findSiretPaymentsOnExercise(year).limit(1).next();
            if (!firstPayment) return;
        }

        const buildId = await establishmentSearchExercisesAdapter.start(year);
        console.info(`Reconstruction establishment-search ${year} (${buildId})`);
        try {
            const fundingBySiret = await readAnnualChorusFunding(year);
            const sirets = [...fundingBySiret.keys()];
            let indexedCount = 0;
            for await (const { batch, metadata } of readEstablishmentMetadata(sirets)) {
                const bySiret = keyBy(metadata, "siret");
                const documents = batch.map(siret => ({
                    ...(bySiret[siret] ?? { siret, siren: Siret.getSiren(siret) }),
                    ...toSearchFunding(fundingBySiret.get(siret)!),
                    year,
                    buildId,
                }));
                await establishmentSearchAdapter.upsertBatch(documents);
                indexedCount += metadata.filter(establishment => establishment.name).length;
            }

            if (sirets.length && !indexedCount) {
                throw new Error("Aucun bénéficiaire rattaché au stock SIRENE/RNA.");
            }
            await establishmentSearchAdapter.removePreviousBuild(year, buildId);
            await establishmentSearchExercisesAdapter.finish(year, buildId, "ready");
            console.info(`establishment-search ${year} : ${indexedCount} SIRET sur ${sirets.length} bénéficiaires.`);
        } catch (error) {
            await establishmentSearchExercisesAdapter.finish(year, buildId, "failed");
            throw error;
        }
    }
}
export default new RebuildEstablishmentSearch();
