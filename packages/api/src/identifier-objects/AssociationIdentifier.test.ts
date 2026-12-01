import DEFAULT_ASSOCIATION from "../../tests/__fixtures__/association.fixture";
import { SIREN, TAHITI, RID } from "./__fixtures__/IdentifierFixture";
import AssociationIdentifier from "./AssociationIdentifier";
import Rid from "./Rid";
import Rna from "./Rna";
import Siren from "./Siren";
import Tahiti from "./Tahiti";

describe("AssociationIdentifier", () => {
    describe("buildIdentifierFromString", () => {
        it.each`
            classObject | value
            ${Siren}    | ${SIREN.value}
            ${Rid}      | ${RID.value}
            ${Tahiti}   | ${TAHITI.value}
        `("return $classObject class given $value", ({ classObject, value }) => {
            const expected = new classObject(value);
            const actual = AssociationIdentifier.buildIdentifierFromString(value);
            expect(actual).toEqual(expected);
        });
    });

    describe("hasBoth", () => {
        it("returns true", () => {
            const expected = true;
            const actual = AssociationIdentifier.fromSirenAndRna(
                new Siren(DEFAULT_ASSOCIATION.siren),
                new Rna(DEFAULT_ASSOCIATION.rna),
            ).hasBoth();
            expect(actual).toEqual(expected);
        });

        it("returns false with only siren", () => {
            const expected = false;
            const actual = AssociationIdentifier.fromSiren(new Siren(DEFAULT_ASSOCIATION.siren)).hasBoth();
            expect(actual).toEqual(expected);
        });

        it("returns false with only rna", () => {
            const expected = false;
            const actual = AssociationIdentifier.fromRna(new Rna(DEFAULT_ASSOCIATION.rna)).hasBoth();
            expect(actual).toEqual(expected);
        });
    });
});
