import { Address } from "../../../../@types/Address";

export interface EstablishmentSearchMetadata {
    siret: string;
    siren: string;
    rna: string | null;
    name: string;
    nameTokens: string[];
    objectTokens: string[];
    address: Address;
    isHeadOffice: boolean;
    departmentCode: string | null;
    apeCode: string | null;
    administrativeStatus: string | null;
}

export interface StateProgramFunding {
    code: string | null;
    paidCents: number;
    engagementIds: string[];
}

// Chorus payments can arrive before the SIRENE record
export interface FundedEstablishment extends Partial<EstablishmentSearchMetadata> {
    siret: string;
    siren: string;
    year: number;
    statePaidCents: number;
    statePrograms: StateProgramFunding[];
    buildId: string;
}

export type EstablishmentSearchDbo = FundedEstablishment & EstablishmentSearchMetadata;
