import { NotAssociationError } from "core";
import DEFAULT_ASSOCIATION from "../../../tests/__fixtures__/association.fixture";
import { AssociationIdentifier, Rna, Siren } from "../../identifier-objects";
import { ASSOCIATION_IDENTIFIER } from "../../identifier-objects/__fixtures__/IdentifierFixture";
import { GetAssociationIdentifiers } from "./get-association-identifiers";
import { GetOneAssociationIdentifier } from "./get-one-association-identifier";

describe("GetOneAssociationIdentifier", () => {
    const SIREN = DEFAULT_ASSOCIATION.siren;
    const mockGetIdentifiers = {
        execute: jest.fn().mockResolvedValue([ASSOCIATION_IDENTIFIER]),
    } as unknown as jest.Mocked<GetAssociationIdentifiers>;
    const usecase = new GetOneAssociationIdentifier(mockGetIdentifiers);

    it("fetches identifiers from GetAssociationIdentifiers", () => {
        usecase.execute(SIREN);
        expect(mockGetIdentifiers.execute).toHaveBeenCalledWith(SIREN);
    });

    it("returns first and only identifier if array length is equal to 1", async () => {
        const expected = ASSOCIATION_IDENTIFIER;
        const actual = await usecase.execute(SIREN);
        expect(actual).toEqual(expected);
    });

    it("returns first complete association identifier if array length is more than 1 ", async () => {
        mockGetIdentifiers.execute.mockResolvedValueOnce([
            AssociationIdentifier.fromSiren(new Siren("200000002")),
            ASSOCIATION_IDENTIFIER,
        ]);
        const expected = ASSOCIATION_IDENTIFIER;
        const actual = await usecase.execute(SIREN);
        expect(actual).toEqual(expected);
    });

    it("returns first association identifier if array length is more than 1", async () => {
        const DUPLICATE = AssociationIdentifier.fromSirenAndRna(new Siren(SIREN), new Rna("W200000000"));
        mockGetIdentifiers.execute.mockResolvedValueOnce([DUPLICATE, ASSOCIATION_IDENTIFIER]);
        const expected = DUPLICATE;
        const actual = await usecase.execute(SIREN);
        expect(actual).toEqual(expected);
    });

    it("throws if no identifier found", async () => {
        mockGetIdentifiers.execute.mockResolvedValueOnce([]);
        await expect(() => usecase.execute(SIREN)).rejects.toThrow(NotAssociationError);
    });
});
