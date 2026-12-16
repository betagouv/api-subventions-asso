import type { ReadableStream } from "node:stream/web";
import type { ApplicationFlatEntity } from "../../../entities/flats/ApplicationFlatEntity";

export default interface ApplicationFlatProvider {
    saveApplicationsFromStream(stream: ReadableStream<ApplicationFlatEntity>): void;
}
