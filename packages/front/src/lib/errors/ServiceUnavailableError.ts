import HttpError from "./HttpError";

export default class ServiceUnavailableError extends HttpError {
    httpCode = 503;
}
