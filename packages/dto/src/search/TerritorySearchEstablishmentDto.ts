import type { Adresse, RnaDto, SiretDto } from "../shared";

export interface TerritorySearchEstablishmentDto {
    siret: SiretDto;
    rna: RnaDto | null;
    name: string;
    adresse: Adresse | null;
    isHeadOffice: boolean;
    amountPaid: number;
    engagementCount: number | null;
}
