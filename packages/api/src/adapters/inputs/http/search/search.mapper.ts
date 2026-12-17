import type { Adresse, RechercheAssociationDto } from "dto";
import type { Address } from "../../../../@types/Address";
import AssociationSearchEntity from "../../../../entities/AssociationSearchEntity";

export function toDto(entity: AssociationSearchEntity): RechercheAssociationDto {
    return {
        siren: entity.siren?.value ?? null,
        rna: entity.rna?.value ?? null,
        siretSiege: entity.mainEstablishmentSiret?.value ?? null,
        name: entity.name,
        adresse: toAddressDto(entity.address),
        nbEtabs: entity.nbEstabs ?? null,
    };
}

export function toAddressDto(address?: Address): Adresse {
    return {
        numero: address?.number ?? null,
        type_voie: address?.type ?? null,
        voie: address?.name ?? null,
        code_postal: address?.postalCode ?? null,
        commune: address?.city ?? null,
    };
}
