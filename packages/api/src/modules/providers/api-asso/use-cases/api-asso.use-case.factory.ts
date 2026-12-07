import apiAssoAdapter from "../../../../adapters/outputs/api/api-asso/api-asso.adapter";
import GetAssociationIdentifiersFromApiAsso from "./get-asso-identifiers-from-api-asso";
import GetRnaAssoUseCase from "./get-rna-asso.use-case";
import TransformRnaStructureToAssoUseCase from "./transform-rna-structure-to-asso.use-case";

export const getIdentifiersFromApiAsso = new GetAssociationIdentifiersFromApiAsso(apiAssoAdapter);
export const transformRnaStructureToAsso = new TransformRnaStructureToAssoUseCase();
export const getRnaAsso = new GetRnaAssoUseCase(apiAssoAdapter, transformRnaStructureToAsso);
