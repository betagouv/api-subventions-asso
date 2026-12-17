<script lang="ts">
    import type { TerritorySearchEstablishmentDto } from "dto";
    import { numberToEuro } from "$lib/helpers/dataHelper";
    import { addressToOneLineString } from "$lib/resources/associations/association.helper";

    let {
        establishment,
        hasSelectedPrograms = false,
    }: {
        establishment: TerritorySearchEstablishmentDto;
        hasSelectedPrograms?: boolean;
    } = $props();

    const address = $derived(addressToOneLineString(establishment.adresse));
    const formattedSiret = $derived(establishment.siret.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, "$1 $2 $3 $4"));
</script>

<article class="establishment fr-p-2w">
    <div>
        <div class="details fr-mb-1v">
            <h3 class="fr-h5 fr-mb-0">{establishment.name}</h3>
            <span class="fr-badge fr-badge--info fr-badge--sm fr-badge--no-icon">
                {establishment.isHeadOffice ? "Siège" : "Établissement secondaire"}
            </span>
        </div>
        <p class="details fr-text--sm fr-text--bold fr-mb-1v">
            {#if establishment.rna}
                <span>RNA : {establishment.rna}</span>
                <span aria-hidden="true">•</span>
            {/if}
            <span>SIRET : {formattedSiret}</span>
        </p>
        <div class="details">
            {#if address}
                <p class="address fr-text--sm fr-text--bold fr-mb-0">
                    <span class="fr-icon-map-pin-2-line" aria-hidden="true"></span>
                    {address}
                </p>
            {/if}
            <a
                class="fr-link fr-link--sm fr-link--icon-right fr-icon-arrow-right-line"
                href="/etablissement/{establishment.siret}"
                aria-label="Consulter la fiche de {establishment.name} (SIRET {formattedSiret})">
                Consulter la fiche
            </a>
        </div>
    </div>

    <div class="payments fr-text--sm">
        <span>{hasSelectedPrograms ? "Versé pour les programmes sélectionnés" : "Total annuel versé par l’État"}</span>
        <strong class="fr-h5 fr-mb-0">{numberToEuro(establishment.amountPaid)}</strong>
        <span class="fr-text--xs fr-mb-0">
            {#if establishment.engagementCount === null}
                Nombre d’engagements indisponible
            {:else}
                {establishment.engagementCount} engagement{establishment.engagementCount > 1 ? "s" : ""} Chorus
            {/if}
        </span>
    </div>
</article>

<style>
    .establishment {
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
        gap: 1.5rem;
        border: 1px solid var(--border-default-grey);
    }

    .details,
    .address {
        display: flex;
        align-items: center;
        gap: 0.25rem 0.5rem;
    }

    .details {
        flex-wrap: wrap;
    }

    .address > span {
        color: var(--text-action-high-blue-france);
    }

    .payments {
        display: grid;
        align-content: center;
        gap: 0.25rem;
        margin: 0;
    }

    @media (--dsfr-max-width-lg) {
        .establishment {
            grid-template-columns: 1fr;
            gap: 1rem;
        }
    }
</style>
