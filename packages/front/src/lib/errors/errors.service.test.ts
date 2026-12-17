import { AxiosError, AxiosHeaders } from "axios";
import { ServiceUnavailableError } from "./index";
import errorsService from "./errors.service";

vi.unmock("axios");

it("keeps the message of a 503 API response", () => {
    const config = { headers: new AxiosHeaders() };
    const message = "Aucun exercice de financement n’est actuellement disponible.";
    const response = { data: { message }, status: 503, statusText: "Service Unavailable", headers: {}, config };
    const error = new AxiosError("Service Unavailable", undefined, config, undefined, response);

    const converted = errorsService.axiosErrorToError(error);

    expect(converted).toBeInstanceOf(ServiceUnavailableError);
    expect(converted).toMatchObject({ httpCode: 503, message });
});
