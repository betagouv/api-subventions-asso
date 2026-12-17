import type { GeoDepartementDto, GeoRegionDto } from "../geoApi/geoApiDto";

export interface TerritorySearchLocations {
    postalCodes: string[];
    departmentCodes: string[];
    regionCodes: string[];
}

export interface TerritorySearchGeographyDto {
    departments: GeoDepartementDto[];
    regions: GeoRegionDto[];
}
