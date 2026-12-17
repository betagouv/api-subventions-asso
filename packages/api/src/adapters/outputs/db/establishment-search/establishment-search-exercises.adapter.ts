import { randomUUID } from "node:crypto";
import { MongoServerError } from "mongodb";
import type ConfigurationEntity from "../../../../modules/configurations/entities/ConfigurationEntity";
import MongoAdapter from "../MongoAdapter";

interface Exercise {
    year: number;
    buildId: string;
    status: "building" | "ready" | "failed";
}

type ExerciseDocument = ConfigurationEntity<Exercise> & { _id: string };

export class EstablishmentSearchExercisesAdapter extends MongoAdapter<ExerciseDocument> {
    collectionName = "configurations";
    private readonly name = "ESTABLISHMENT-SEARCH-EXERCISE";

    createIndexes() {
        // The configurations collection already has indexes on name and _id
    }

    private key(year: number) {
        return `${this.name}-${year}`;
    }

    async find(year: number) {
        const document = await this.collection.findOne({ _id: this.key(year) });
        return document?.data;
    }

    findReady() {
        return this.collection
            .find({ name: this.name, "data.status": "ready" })
            .sort({ "data.year": -1 })
            .map(({ data }) => data)
            .toArray();
    }

    async start(year: number) {
        const buildId = randomUUID();
        try {
            await this.collection.updateOne(
                { _id: this.key(year), "data.status": { $ne: "building" } },
                { $set: { name: this.name, data: { year, buildId, status: "building" }, updatedAt: new Date() } },
                { upsert: true },
            );
            return buildId;
        } catch (error) {
            if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
            throw new Error(`Exercice ${year} déjà en cours de reconstruction.`);
        }
    }

    async finish(year: number, buildId: string, status: "ready" | "failed") {
        const result = await this.collection.updateOne(
            { _id: this.key(year), "data.buildId": buildId, "data.status": "building" },
            { $set: { "data.status": status, updatedAt: new Date() } },
        );
        if (!result.matchedCount) throw new Error(`Le verrou de reconstruction de l'exercice ${year} a changé.`);
    }
}

export default new EstablishmentSearchExercisesAdapter();
