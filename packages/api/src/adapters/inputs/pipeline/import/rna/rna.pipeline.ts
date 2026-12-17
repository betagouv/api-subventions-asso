import { pipeline } from "stream/promises";
import rnaMapper, { RnaMapper } from "./rna.mapper";
import rnaAdapter from "../../../../outputs/db/rna/rna.adapter";
import { Readable, Transform, Writable } from "stream";
import { RnaWaldecDto } from "./rna.dto";
import RnaDbo from "../../../../outputs/db/rna/rna.dbo";
import { RnaPort } from "../../../../outputs/db/rna/rna.port";
import { DataLogPort } from "../../../../outputs/db/data-log/data-log.port";
import dataLogAdapter from "../../../../outputs/db/data-log/data-log.adapter";
import { AssociationSearchPort } from "../../../../outputs/db/association-search/association-search.port";
import associationSearchAdapter from "../../../../outputs/db/association-search/association-search.adapter";
import { ImportPipeline } from "../import-pipeline";
import { ParquetParser } from "../../../parquet.parser";
import { NoSireneImportError } from "../errors/no-sirene-import.error";
import updateEstablishmentSearchMetadata, {
    type UpdateEstablishmentSearchMetadata,
} from "../../../../../usecases/search/update-establishment-search-metadata";

export class RnaPipeline extends ImportPipeline {
    constructor(
        public parser: ParquetParser<RnaWaldecDto>,
        public mapper: RnaMapper,
        public rnaPort: RnaPort,
        public searchPort: AssociationSearchPort,
        public logPort: DataLogPort,
        private updateMetadata: Pick<UpdateEstablishmentSearchMetadata, "execute">,
    ) {
        super();
    }

    async run(filePath: string) {
        const stages: (Readable | Transform | Writable)[] = [Readable.from(this.parser.parse(filePath))];

        const lastSireneImport = await this.logPort.getLastImportByProvider("sirene-unite-legale");
        const lastRnaImport = await this.logPort.getLastImportByProvider("rna");

        console.log(lastSireneImport, lastRnaImport);

        const orderError = new NoSireneImportError();
        if (!lastSireneImport) throw orderError;
        if (lastRnaImport && lastSireneImport < lastRnaImport) throw orderError;

        if (lastRnaImport) {
            console.log(`Updating RNA Waldec since ${lastRnaImport}`);
            stages.push(
                new Transform({
                    objectMode: true,
                    transform: (batch: RnaWaldecDto[], _enc, callback) => {
                        try {
                            callback(
                                null,
                                batch.filter(dto => new Date(dto.maj_time!) > lastRnaImport),
                            );
                        } catch (err) {
                            callback(err as Error);
                        }
                    },
                }),
            );
        } else console.log("Starting first RNA waldec importation");

        stages.push(
            new Transform({
                objectMode: true,
                transform: (batch: RnaWaldecDto[], _enc, callback) => {
                    this.report.parsedCount += batch.length;
                    try {
                        const dbos = batch.map(row => this.mapper.toDbo(row));
                        callback(null, dbos);
                    } catch (err) {
                        callback(err as Error);
                    }
                },
            }),
            new Writable({
                objectMode: true,
                write: async (dbos: RnaDbo[], _enc, callback) => {
                    console.log(`Writting ${dbos.length} RNA documents`);
                    try {
                        if (dbos.length > 0) {
                            const identities = dbos
                                // association-search requires a title
                                .filter((dbo): dbo is RnaDbo & { titre: string } => Boolean(dbo.titre))
                                .map(dbo => this.mapper.toAssociationSearch(dbo));
                            await this.searchPort.upsertFromRna(identities);
                            if (lastRnaImport) await this.rnaPort.upsertMany(dbos);
                            else await this.rnaPort.insertMany(dbos);
                            if (identities.length) {
                                await this.updateMetadata.execute({
                                    sirens: identities.flatMap(identity => identity.siren ?? []),
                                    rnas: identities.map(identity => identity.rna),
                                });
                            }
                            this.report.importedCount += dbos.length;
                            console.log(`Upserted ${dbos.length} new Rna documents`);
                        }
                        callback();
                    } catch (err) {
                        callback(err as Error);
                    }
                },
            }),
        );

        await pipeline(stages);
        return this.report;
    }
}

const rnaPipeline = new RnaPipeline(
    new ParquetParser<RnaWaldecDto>(),
    rnaMapper,
    rnaAdapter,
    associationSearchAdapter,
    dataLogAdapter,
    updateEstablishmentSearchMetadata,
);
export default rnaPipeline;
