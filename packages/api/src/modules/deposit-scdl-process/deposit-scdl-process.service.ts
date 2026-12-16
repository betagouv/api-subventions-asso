import DepositScdlLogEntity from "./entities/depositScdlLog.entity";
import { CreateDepositScdlLogDto, DepositScdlLogDto } from "dto";
import { BadRequestError, ConflictError, NotFoundError } from "core";
import depositScdlProcessCheckService from "./check/deposit-scdl-process.check.service";
import DepositScdlLogDtoMapper from "./deposit-scdl-log.dto.mapper";
import scdlService from "../providers/scdl/scdl.service";
import { detectCsvDelimiter } from "../../shared/helpers/FileHelper";
import UploadedFileInfosEntity from "./entities/uploadedFileInfos.entity";
import MiscScdlGrantEntity from "../providers/scdl/entities/MiscScdlGrantEntity";
import { Stringifier, stringify } from "csv-stringify";
import MiscScdlMapper from "../providers/scdl/mappers/misc-scdl.mapper";
import { formatDateToYYYYMMDDWithSeparator } from "../../shared/helpers/DateHelper";
import Siret from "../../identifier-objects/Siret";
import MiscScdlProducerEntity from "../providers/scdl/entities/MiscScdlProducerEntity";
import dataLogService from "../data-log/dataLog.service";
import s3StorageService from "../s3-file/s3-storage.service";
import { ScdlParsedInfos } from "../providers/scdl/@types/ScdlParsedInfos";
import { MixedParsedError } from "../providers/scdl/@types/Validation";
import { ScdlStorableGrant } from "../providers/scdl/@types/ScdlStorableGrant";
import ScdlErrorStats from "./entities/ScdlErrorStats";
import notifyService from "../notify/notify.service";
import { NotificationType } from "../notify/@types/NotificationType";
import { isUserAdmin } from "../../shared/helpers/UserHelper";
import { DepositLogPort } from "../../adapters/outputs/db/deposit-log/deposit-log.port";
import ExerciceLineCount from "./entities/exerciceLineCount";
import UserEntity from "../../domain/users/UserEntity";
import { AssociationSearchPort } from "../../adapters/outputs/db/association-search/association-search.port";
import { Siren } from "../../identifier-objects";

export class DepositScdlProcessService {
    constructor(
        private readonly depositLogPort: DepositLogPort,
        private readonly associationSearchPort: AssociationSearchPort,
    ) {}

    FIRST_STEP = 1;
    SECOND_STEP = 2;
    CSV_EXT = ".csv";

    public async getDepositLog(userId: string): Promise<DepositScdlLogEntity | null> {
        return await this.depositLogPort.findOneByUserId(userId);
    }

    public async deleteDepositLog(userId: string): Promise<void> {
        const existingDepositLog = await this.getDepositLog(userId);
        if (existingDepositLog && existingDepositLog.uploadedFileInfos) {
            await s3StorageService.deleteUserFile(userId, existingDepositLog.uploadedFileInfos.fileName);
        }
        await this.depositLogPort.deleteByUserId(userId);
        return;
    }

    async createDepositLog(
        createDepositScdlLogDto: CreateDepositScdlLogDto,
        userId: string,
    ): Promise<DepositScdlLogEntity> {
        const existingDepositLog = await this.getDepositLog(userId);
        if (existingDepositLog) {
            throw new ConflictError("Deposit log already exists");
        }
        depositScdlProcessCheckService.validateCreate(createDepositScdlLogDto);
        const allocatorName = await this.resolveAllocatorName(createDepositScdlLogDto.allocatorSiret);
        const depositLogEntity = DepositScdlLogDtoMapper.createDepositScdlLogDtoToEntity(
            createDepositScdlLogDto,
            allocatorName,
            userId,
            this.FIRST_STEP,
        );
        await this.depositLogPort.insertOne(depositLogEntity);
        return depositLogEntity;
    }

    async updateDepositLog(
        step: number,
        depositScdlLogDto: DepositScdlLogDto,
        userId: string,
    ): Promise<DepositScdlLogEntity> {
        const existingDepositLog = await this.getDepositLog(userId);
        if (!existingDepositLog) {
            throw new NotFoundError("No deposit log found for this user");
        }
        depositScdlProcessCheckService.validateUpdateConsistency(depositScdlLogDto, step);

        const hasSiretChanged =
            depositScdlLogDto.allocatorSiret !== undefined &&
            depositScdlLogDto.allocatorSiret !== existingDepositLog.allocatorSiret;

        const shouldRetryNameLookup =
            !!existingDepositLog.allocatorSiret && existingDepositLog.allocatorName === undefined;

        if (hasSiretChanged) {
            depositScdlLogDto.allocatorName = await this.resolveAllocatorName(depositScdlLogDto.allocatorSiret);
        } else if (shouldRetryNameLookup) {
            depositScdlLogDto.allocatorName = await this.resolveAllocatorName(existingDepositLog.allocatorSiret);
        }

        const partialDepositLog: Partial<DepositScdlLogEntity> = {
            step,
            userId,
            ...depositScdlLogDto,
        };
        return this.depositLogPort.updatePartial(partialDepositLog);
    }

    private async resolveAllocatorName(siret?: string): Promise<string | undefined> {
        if (!siret || !Siret.isSiret(siret)) {
            return undefined;
        }

        try {
            const associations = await this.associationSearchPort.findByIdentifier(new Siren(Siret.getSiren(siret)));
            if (associations.length === 0) return undefined;
            else {
                const mostAccurateName = associations.find(asso => asso.rna && asso.siren); // select any association with both rna and siren
                if (!mostAccurateName) return associations[0].name; // else select the first one
                return mostAccurateName.name;
            }
        } catch (e) {
            console.log(e);
            console.error(`Error while looking up allocator name for siret ${siret}`);
            return undefined;
        }
    }

    async validateScdlFile(
        userId: string,
        file?: Express.Multer.File,
        depositScdlLogDto?: DepositScdlLogDto,
        pageName?: string | undefined,
        processedExercices?: number[],
    ): Promise<DepositScdlLogEntity> {
        const existingDepositLog = await this.getDepositLog(userId);
        if (!existingDepositLog) {
            throw new NotFoundError("No deposit log found for this user");
        }

        const fileToParse =
            file ?? (await s3StorageService.getUserFile(userId, existingDepositLog.uploadedFileInfos!.fileName));

        if (file) {
            if (!depositScdlLogDto) {
                throw new BadRequestError("depositScdlLogDto is required when a file is provided");
            }

            depositScdlLogDto.allocatorSiret = existingDepositLog.allocatorSiret;
            depositScdlProcessCheckService.validateUpdateConsistency(depositScdlLogDto, this.SECOND_STEP);
        }

        const parsedSheetName = file ? pageName : existingDepositLog.uploadedFileInfos?.sheetName;

        const { parsedInfos, errors } = this.parseFile(fileToParse, parsedSheetName, processedExercices);

        if (file) {
            await s3StorageService.uploadAndReplaceUserFile(file, userId);
        }

        const hasSameAllocatorSiret =
            !!existingDepositLog.allocatorSiret &&
            parsedInfos.allocatorsSiret.length === 1 &&
            parsedInfos.allocatorsSiret[0] === existingDepositLog.allocatorSiret;
        let existingLinesInDbOnSamePeriod: number = 0;
        const lineCountsByExercice: ExerciceLineCount[] = [];
        if (hasSameAllocatorSiret) {
            const documentsInDB: MiscScdlGrantEntity[] = await scdlService.getGrantsOnPeriodByAllocator(
                parsedInfos.allocatorsSiret[0],
                parsedInfos.grantCoverageYears,
            );
            existingLinesInDbOnSamePeriod = documentsInDB.length;

            const lineCountByExercice: Record<number, number> = {};
            for (const doc of documentsInDB) {
                lineCountByExercice[doc.exercice] = (lineCountByExercice[doc.exercice] ?? 0) + 1;
            }

            parsedInfos.grantCoverageYears.forEach(exercice => {
                const parsedLine = parsedInfos.lineCountsByExercice[exercice] ?? 0;
                const inDb = lineCountByExercice[exercice] ?? 0;

                lineCountsByExercice.push(new ExerciceLineCount(exercice, parsedLine, inDb));
            });
        }

        const uploadedFileInfos = new UploadedFileInfosEntity(
            fileToParse.originalname,
            new Date(),
            parsedInfos.allocatorsSiret,
            parsedInfos.grantCoverageYears,
            parsedInfos.parseableLines,
            parsedInfos.totalLines,
            lineCountsByExercice,
            parsedInfos.missingHeaders,
            existingLinesInDbOnSamePeriod,
            new ScdlErrorStats(errors),
            pageName,
            processedExercices,
        );

        return this.depositLogPort.updatePartial(
            new DepositScdlLogEntity(
                userId,
                this.SECOND_STEP,
                undefined,
                undefined,
                undefined,
                true,
                uploadedFileInfos,
            ),
        );
    }

    private parseFile(
        file: Express.Multer.File,
        pageName: string | undefined,
        processedExercices?: number[],
    ): {
        entities: ScdlStorableGrant[];
        errors: MixedParsedError[];
        parsedInfos: ScdlParsedInfos;
    } {
        const fileContent = file.buffer;
        const isCsv = file.originalname.toLowerCase().endsWith(this.CSV_EXT);

        if (isCsv) {
            const delimiter = detectCsvDelimiter(fileContent);
            return scdlService.parseCsv(fileContent, delimiter, undefined, processedExercices);
        } else {
            return scdlService.parseXls(fileContent, pageName, undefined, processedExercices);
        }
    }

    findAll(): Promise<DepositScdlLogEntity[]> {
        return this.depositLogPort.findAll();
    }

    async generateExistingGrantsCsv(userId: string): Promise<{ csv: string; fileName: string }> {
        const existingDepositLog = await this.getDepositLog(userId);
        if (!existingDepositLog) {
            throw new NotFoundError("No deposit log found for this user");
        }

        const allocatorsSiret = existingDepositLog.uploadedFileInfos?.allocatorsSiret;
        const exercices = existingDepositLog.uploadedFileInfos?.grantCoverageYears;

        if (!allocatorsSiret || allocatorsSiret.length !== 1 || !exercices) {
            throw new NotFoundError("cannot get existing grants");
        }

        const grants = await scdlService.getGrantsOnPeriodByAllocator(allocatorsSiret[0], exercices);

        const stringifier = stringify({
            header: true,
            quoted: true,
            quoted_empty: true,
        });

        grants.forEach(entity => {
            const dto = MiscScdlMapper.grantToSCDL(entity);
            stringifier.write(dto);
        });
        stringifier.end();

        const csv = await this.streamToString(stringifier);
        const fileName = this.getFilename(allocatorsSiret[0], exercices);
        return { csv, fileName };
    }

    private getFilename(allocatorSiret: string, exercices: number[]): string {
        const exercicesString = exercices.sort((a, b) => a - b).join("-");

        const formattedDate = formatDateToYYYYMMDDWithSeparator(new Date(), "");

        return `existing-grants-${allocatorSiret}-${exercicesString}-${formattedDate}.csv`;
    }

    private async streamToString(stream: Stringifier): Promise<string> {
        const chunks: string[] = [];

        for await (const chunk of stream) {
            chunks.push(chunk);
        }
        return chunks.join("");
    }

    public async getFileDownloadUrl(userId: string): Promise<string> {
        const existingDepositLog = await this.getDepositLog(userId);

        const fileName = existingDepositLog?.uploadedFileInfos?.fileName;

        if (!fileName) {
            throw new NotFoundError("No file found for this user");
        }

        return s3StorageService.getUserFileDownloadUrl(userId, fileName);
    }

    async parseAndPersistScdlFile(user: UserEntity) {
        const userId = user.id;
        const existingDepositLog = await this.getDepositLog(userId);
        if (!existingDepositLog) {
            throw new NotFoundError("No deposit log found for this user");
        }

        await depositScdlProcessCheckService.finalCheckBeforePersist(existingDepositLog);

        const siret = new Siret(existingDepositLog.allocatorSiret!);
        let producer: MiscScdlProducerEntity | null = await scdlService.getProducer(siret);

        if (!producer) {
            producer = await scdlService.createProducer(siret);
        }

        const file = await s3StorageService.getUserFile(userId, existingDepositLog.uploadedFileInfos!.fileName);

        const { entities, errors, parsedInfos } = this.parseFile(
            file,
            existingDepositLog.uploadedFileInfos?.sheetName,
            existingDepositLog.uploadedFileInfos?.processedExercices,
        );

        const hasBlockingErrors = errors.some(error => error.bloquant === "oui");
        if (hasBlockingErrors) {
            throw new BadRequestError("file contains blocking errors that must be resolved");
        }

        await scdlService.persist(producer, entities);

        await s3StorageService.deleteUserFile(userId, existingDepositLog.uploadedFileInfos!.fileName);

        await dataLogService.addFromFile({
            providerId: producer.siret,
            providerName: producer.name,
            fileName: file.originalname,
            userId: userId,
            fromAdmin: isUserAdmin(user),
        });

        await notifyService.notify(NotificationType.DEPOSIT_SCDL_SUCCESS, {
            providerName: producer.name,
            providerSiret: producer.siret,
            grantCoverageYears: parsedInfos.grantCoverageYears,
            parsedLines: parsedInfos.parseableLines,
        });

        return this.depositLogPort.deleteByUserId(userId);
    }
}
