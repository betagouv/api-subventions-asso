<script lang="ts">
    import Store from "$lib/core/Store";

    interface Props {
        totalPages: number;
        currentPage: Store<number>;
        hrefForPage?: (page: number) => string;
        onchange?: (page: number) => void;
    }

    let { totalPages, currentPage, hrefForPage, onchange = () => {} }: Props = $props();

    const changePage = (page: number) => {
        if (hrefForPage) return;
        if (page < 1 || page > totalPages) return;
        currentPage.set(page);
        onchange(page);
    };

    function numbersBetween(a: number, b: number) {
        return Array.from({ length: b - a + 1 }, (_, index) => index + a);
    }

    const visibleLinks = $derived(definePages($currentPage));

    function definePages(currentPage: number) {
        const maxVisiblePages = 10;
        const smallSliceSize = 1;
        const sliceSize = 3;

        // all pages
        if (totalPages <= maxVisiblePages) {
            return numbersBetween(1, totalPages);
        }

        // first n pages
        if (currentPage < sliceSize + 1) {
            return [
                ...numbersBetween(1, Math.max(sliceSize, currentPage + 1)),
                null,
                ...numbersBetween(totalPages - sliceSize + 1, totalPages),
            ];
        }

        // last n pages
        if (currentPage > totalPages - sliceSize) {
            return [
                ...numbersBetween(1, sliceSize),
                null,
                ...numbersBetween(Math.min(totalPages - sliceSize + 1, currentPage - 1), totalPages),
            ];
        }

        // slices
        return [
            ...numbersBetween(1, sliceSize),
            null,
            ...numbersBetween(currentPage - smallSliceSize, currentPage + smallSliceSize),
            null,
            ...numbersBetween(totalPages - sliceSize + 1, totalPages),
        ];
    }
</script>

<!-- svelte-ignore a11y_no_redundant_roles -->
<nav role="navigation" class="fr-pagination" aria-label="Pagination">
    <ul class="fr-pagination__list">
        {#if $currentPage !== 1}
            <li>
                <a
                    class="fr-pagination__link fr-pagination__link--prev fr-pagination__link--lg-label"
                    href={hrefForPage?.($currentPage - 1) ?? `#${$currentPage}`}
                    onclick={() => changePage($currentPage - 1)}>
                    Page précédente
                </a>
            </li>
        {/if}
        {#each visibleLinks as visibleLink, i (i)}
            {#if visibleLink}
                <li>
                    <a
                        class="fr-pagination__link"
                        aria-current={visibleLink === $currentPage ? "page" : null}
                        title="Page {visibleLink}"
                        href={hrefForPage?.(visibleLink) ?? `#${visibleLink}`}
                        onclick={() => changePage(visibleLink)}>
                        {visibleLink}
                    </a>
                </li>
            {:else}
                <li>
                    <span class="fr-pagination__link fr-label--disabled">...</span>
                </li>
            {/if}
        {/each}
        {#if $currentPage !== totalPages}
            <li>
                <a
                    class="fr-pagination__link fr-pagination__link--next fr-pagination__link--lg-label"
                    href={hrefForPage?.($currentPage + 1) ?? `#${$currentPage + 1}`}
                    onclick={() => changePage($currentPage + 1)}>
                    Page suivante
                </a>
            </li>
        {/if}
    </ul>
</nav>
