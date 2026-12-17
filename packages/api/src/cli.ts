import "reflect-metadata";
import { mkdirSync, existsSync } from "fs";
import "./configurations/env.conf";

import FonjepCli from "./adapters/inputs/cli/fonjep.cli";
import ChorusCli from "./adapters/inputs/cli/chorus.cli";
import OsirisCli from "./adapters/inputs/cli/osiris/osiris.cli";
import UserCli from "./adapters/inputs/cli/user.cli";
import ConsumerCli from "./adapters/inputs/cli/consumer.cli";
import { connectDB } from "./shared/MongoConnection";

import { CliStaticInterface } from "./@types";

import SubventiaCli from "./adapters/inputs/cli/subventia.cli";
import DemarchesSimplifieesCli from "./adapters/inputs/cli/demarches-simplifiees.cli";
import GisproCli from "./adapters/inputs/cli/gispro.cli";
import DauphinCli from "./adapters/inputs/cli/dauphin.cli";
import AdminStructureCli from "./adapters/inputs/cli/admin-structure.cli";
import DumpCli from "./adapters/inputs/cli/dump.cli";
import publishLogs from "./usecases/posthog/publish-logs";
import ScdlCli from "./adapters/inputs/cli/scdl.cli";
import { initIndexes } from "./shared/MongoInit";
import GeoCli from "./adapters/inputs/cli/geo.cli";
import DataBretagneCli from "./adapters/inputs/cli/data-bretagne.cli";
import SireneStockUniteLegaleCli, {
    createSireneStockUniteLegaleCli,
} from "./adapters/inputs/cli/sirene-stock-unite-legale.cli";
import EstablishmentCli, { createEstablishmentCli } from "./adapters/inputs/cli/establishment.cli";
import AmountsVsProgramRegionCli from "./adapters/inputs/cli/amounts-vs-program-region.cli";
import ScdlBatchCli from "./adapters/inputs/cli/scdl-batch.cli";
import HeliosCli from "./adapters/inputs/cli/helios/helios.cli";
import createHeliosCli from "./adapters/inputs/cli/helios/helios.cli.factory";
import DepositLogCli from "./adapters/inputs/cli/scdl-deposit.cli";
import chorusPipeline from "./adapters/inputs/pipeline/import/chorus/chorus.pipeline";
import rebuildEstablishmentSearch from "./usecases/search/rebuild-establishment-search";
import updateFlatByExercise from "./modules/providers/chorus/use-cases/update-flat-by-exercise";
import rnaCli, { RnaCli } from "./adapters/inputs/cli/rna.cli";
import OmogenCli, { createOmogenCli } from "./adapters/inputs/cli/omogen.cli";
import { providersS3Adapter } from "./adapters/outputs/s3/s3.adapter";
import DownloadFile from "./usecases/download-file";
import chorusUpload from "./adapters/inputs/pipeline/upload/chorus/chorus.upload";

async function main() {
    await connectDB();
    await initIndexes();

    if (!existsSync("./logs")) {
        mkdirSync("./logs");
    }

    const controllers: CliStaticInterface[] = [
        OsirisCli,
        UserCli,
        ChorusCli,
        FonjepCli,
        SubventiaCli,
        ConsumerCli,
        DemarchesSimplifieesCli,
        GisproCli,
        DauphinCli,
        AdminStructureCli,
        DumpCli,
        ScdlCli,
        GeoCli,
        DataBretagneCli,
        SireneStockUniteLegaleCli,
        EstablishmentCli,
        AmountsVsProgramRegionCli,
        ScdlBatchCli,
        HeliosCli,
        DepositLogCli,
        RnaCli,
        OmogenCli,
    ];

    const factoryMap = new Map([
        [DumpCli.cmdName, { factory: () => new DumpCli(publishLogs) }],
        [HeliosCli.cmdName, { factory: createHeliosCli }],
        [
            ChorusCli.cmdName,
            {
                factory: () =>
                    new ChorusCli(
                        chorusUpload,
                        new DownloadFile(providersS3Adapter),
                        providersS3Adapter,
                        chorusPipeline,
                        updateFlatByExercise,
                        rebuildEstablishmentSearch,
                    ),
            },
        ],
        [EstablishmentCli.cmdName, { factory: createEstablishmentCli }],
        [RnaCli.cmdName, { factory: () => rnaCli }],
        [SireneStockUniteLegaleCli.cmdName, { factory: createSireneStockUniteLegaleCli }],
        [OmogenCli.cmdName, { factory: createOmogenCli }],
    ]);

    const args = process.argv.slice(2);

    const Controller = controllers.find(controller => controller.cmdName === args[0]);

    if (!Controller) {
        throw new Error(`Controller ${args[0]} not found`);
    }

    let instance: unknown;
    if (factoryMap.has(Controller.cmdName)) {
        instance = factoryMap.get(Controller.cmdName)!.factory();
    } else {
        instance = new Controller() as unknown;
    }

    // @ts-expect-error: make a type for controller
    if (!instance[args[1]]) {
        throw new Error(`Method ${args[1]} not found in controller ${args[0]}`);
    }

    // @ts-expect-error: make a type for controller
    const result = instance[args[1]].call(instance, ...args.slice(2));

    if (result instanceof Promise) {
        result.catch(console.error).finally(() => process.exit());
    }
}

main();
