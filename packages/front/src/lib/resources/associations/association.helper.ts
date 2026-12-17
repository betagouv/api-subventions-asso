import { isAssoCategory } from "$lib/helpers/entrepriseHelper";
import { type Adresse, SearchSort } from "dto";
import { encodeQuerySearch } from "$lib/helpers/urlHelper";

export const isAddressValid = address => {
    if (!address) return false;
    const mandatoryFields = ["type_voie", "voie", "code_postal", "commune"];
    return mandatoryFields.every(field => address[field]);
};

export const addressToOneLineString = address => {
    if (!address) return address;
    const { numero, type_voie, voie, code_postal, commune } = address;
    return [numero, type_voie, voie, code_postal, commune]
        .filter(str => str)
        .map(str => String(str).toUpperCase())
        .join(" ");
};

export const getFirstPartAddress = (address: Adresse) => {
    if (!address) return address;
    const { numero, type_voie, voie } = address;
    return [numero, type_voie, voie]
        .filter(str => str)
        .map(str => String(str))
        .map(str => str.toUpperCase())
        .join(" ");
};

export const getLastPartAddress = (address: Adresse) => {
    if (!address) return address;
    const { code_postal, commune } = address;
    return [code_postal, commune]
        .filter(str => str)
        .map(str => String(str))
        .map(str => str.toUpperCase())
        .join(" ");
};

export const getAddress = association => {
    if (isAddressValid(association.adresse_siege_rna)) return association.adresse_siege_rna;
    if (isAddressValid(association.adresse_siege_siren)) return association.adresse_siege_siren;
    return null;
};

export const getImmatriculation = association => {
    return association.date_creation_rna || association.date_creation_siren || null;
};

export const getModification = association => {
    return association.date_modification_rna || association.date_modification_siren || null;
};

export const getSiegeSiret = association => association.siren + association.nic_siege;

export const isAssociation = association => !!association?.rna || isAssoCategory(association?.categorie_juridique);

export function getAssociationSearchUrl(
    value: string,
    location?: string,
    nameOnly = false,
    sort = SearchSort.RELEVANCE,
) {
    const params = new URLSearchParams();
    if (location) params.set("location", location);
    if (sort !== SearchSort.RELEVANCE) params.set("sort", sort);
    if (nameOnly) params.set("nameOnly", "true");
    const query = params.toString();

    return `/search/${encodeQuerySearch(value)}${query ? `?${query}` : ""}`;
}
