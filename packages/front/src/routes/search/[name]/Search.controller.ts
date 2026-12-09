import { goto } from "$app/navigation";
import Store from "$lib/core/Store";
import { returnInfinitePromise } from "$lib/helpers/promiseHelper";
import { decodeQuerySearch, encodeQuerySearch } from "$lib/helpers/urlHelper";
import { isRna, isSiren } from "$lib/helpers/identifierHelper";
import associationService, {
    type PaginatedAssociationSearchResult,
} from "$lib/resources/associations/association.service";
import rnaSirenService from "$lib/resources/open-source/rna-siren/rna-siren.service";
import { removeWhiteSpace } from "$lib/helpers/stringHelper";
import { SearchSort } from "dto";

export default class SearchController {
    inputSearch: Store<string>;
    searchResults = new Store<PaginatedAssociationSearchResult>({
        nbPages: 1,
        page: 1,
        total: 0,
        results: [],
    });
    searchPromise: Store<Promise<unknown>>;
    duplicatesFromIdentifier: Store<string[] | null>;
    currentPage = new Store(1);
    isLastSearchCompany = new Store(false);
    location: Store<string>;
    selectedSort: Store<SearchSort>;
    nameOnly: Store<boolean>;

    constructor(name = "", location?: string, sort: SearchSort = SearchSort.RELEVANCE, nameOnly = false) {
        this.inputSearch = new Store(decodeQuerySearch(name).trim());
        this.location = new Store(location ?? "");
        this.selectedSort = new Store(sort);
        this.nameOnly = new Store(nameOnly);
        this.duplicatesFromIdentifier = new Store(null);
        this.searchPromise = new Store(returnInfinitePromise());
        this.searchPromise.set(this.fetchAssociations());
    }

    async fetchAssociations(page = 1) {
        const input = this.inputSearch.value.trim();
        const inputId = removeWhiteSpace(input);
        const isAssociationIdSearch = isSiren(inputId) || isRna(inputId);
        this.isLastSearchCompany.set(false);
        try {
            const search = await associationService.search(input, {
                page,
                location: this.location.value || undefined,
                sort: this.selectedSort.value,
                nameOnly: this.nameOnly.value,
            });

            // display alert if there are duplicates in rna-siren links
            if (isAssociationIdSearch && search.results.length) {
                const linkedIdentifierKey = isSiren(inputId) ? "rna" : "siren";
                const links = await rnaSirenService.getAssociatedIdentifier(inputId).catch(() => null);
                const duplicates = [...new Set(links?.map(link => link[linkedIdentifierKey]))];
                this.duplicatesFromIdentifier.set(duplicates.length > 1 ? duplicates : null);
            } else this.duplicatesFromIdentifier.set(null);

            this.searchResults.set(search);
            this.currentPage.set(search.page);
            // reload same page to save search in history
            goto(this.getSearchUrl(), { replaceState: true });
        } catch (e) {
            if ((e as { httpCode?: number }).httpCode === 422) this.isLastSearchCompany.set(true);
        }
    }

    getSearchUrl() {
        const params = new URLSearchParams();
        if (this.location.value) params.set("location", this.location.value);
        if (this.selectedSort.value !== SearchSort.RELEVANCE) params.set("sort", this.selectedSort.value);
        if (this.nameOnly.value) params.set("nameOnly", "true");
        const query = params.toString();

        return `/search/${encodeQuerySearch(this.inputSearch.value)}${query ? `?${query}` : ""}`;
    }

    updateNbEtabsLabel() {
        const nbAssos = this.searchResults.value.total;
        return nbAssos > 1 ? `${nbAssos} résultats trouvés` : `${nbAssos} résultat trouvé`;
    }

    onSubmit(input: string, location?: string, nameOnly = false) {
        this.location.set(location ?? "");
        this.inputSearch.set(input.trim());
        this.nameOnly.set(nameOnly);
        this.searchPromise.set(this.fetchAssociations());
    }

    selectPage(page: number) {
        this.searchPromise.set(this.fetchAssociations(page));
    }

    selectSort(sort: SearchSort) {
        this.selectedSort.set(sort);
        this.searchPromise.set(this.fetchAssociations());
    }
}
