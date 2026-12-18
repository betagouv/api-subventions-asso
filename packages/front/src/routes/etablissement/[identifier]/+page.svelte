<script lang="ts">
    import TabsEtab from "./components/TabsEtab.svelte";
    import { EstablishmentController } from "./Establishment.controller";
    import DataNotFound from "$lib/components/DataNotFound.svelte";
    import ErrorAlert from "$lib/components/ErrorAlert.svelte";
    import InfosLegales from "$lib/components/InfosLegales/InfosLegales.svelte";
    import FullPageSpinner from "$lib/components/FullPageSpinner.svelte";
    import StructureTitle from "$lib/components/StructureTitle/StructureTitle.svelte";
    import Alert from "$lib/dsfr/Alert.svelte";
    import type { PageProps } from "./$types";

    let { params }: PageProps = $props();
    const id = $derived(params.identifier);

    const controller = $derived(new EstablishmentController(id));
    const promises = $derived(controller.promises);
    const titles = $derived(controller.titles);

    let pageTitle = $state("Établissement");
    $effect(() => {
        pageTitle = `Établissement ${id}`;
        promises
            .then(result => {
                const asso = (result as { association?: { denomination_rna?: string; denomination_siren?: string } })
                    ?.association;
                const name = asso?.denomination_rna || asso?.denomination_siren;
                if (name) pageTitle = `Établissement ${id} - ${name}`;
            })
            .catch(() => (pageTitle = `Erreur - Établissement ${id}`));
    });
    import PageTitle from "$lib/components/PageTitle.svelte";
</script>

<PageTitle title={pageTitle} />
{#await promises}
    <FullPageSpinner description="Chargement de l'établissement {id} en cours ..." />
{:then result}
    <div class="fr-mb-3w">
        <StructureTitle siret={id} />
    </div>
    <div class="fr-mb-6w">
        <InfosLegales association={result.association} establishment={result.establishment} />
    </div>
    <div class="fr-mb-6w">
        <TabsEtab establishment={result.establishment} {titles} identifier={id} />
    </div>
{:catch error}
    {#if error.httpCode === 404}
        <DataNotFound />
    {:else if error.httpCode === 422}
        <div class="fr-mb-3w">
            <Alert type="warning" title="Attention">
                Il semblerait que vous cherchiez un établissement d'une entreprise et non d'une association
            </Alert>
        </div>
    {:else}
        <ErrorAlert message={error.message} />
    {/if}
{/await}
