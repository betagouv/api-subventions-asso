import type { TerritorySearchLocations } from "./TerritorySearchLocations";

export interface TerritorySearchCriteria extends TerritorySearchLocations {
    keyword?: string;
    year?: number;
    minPaidCents?: number;
    maxPaidCents?: number;
    apeCode?: string;
    excludeClosed?: boolean;
}

export interface TerritorySearchOptions extends TerritorySearchCriteria {
    programs?: string[];
    page?: number;
}
