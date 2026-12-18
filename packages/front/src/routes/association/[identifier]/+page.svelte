<script lang="ts">
    import TabsAsso from "./components/TabsAsso.svelte";
    import { AssociationController } from "./Association.controller";
    import DuplicateAlert from "./components/DuplicateAlert.svelte";
    import Alert from "$lib/dsfr/Alert.svelte";
    import ErrorAlert from "$lib/components/ErrorAlert.svelte";
    import InfosLegales from "$lib/components/InfosLegales/InfosLegales.svelte";
    import DataNotFound from "$lib/components/DataNotFound.svelte";
    import FullPageSpinner from "$lib/components/FullPageSpinner.svelte";
    import StructureTitle from "$lib/components/StructureTitle/StructureTitle.svelte";
    import type { PageProps } from "./$types";

    let { params }: PageProps = $props();
    const identifier = $derived(params.identifier);

    const controller = $derived(new AssociationController(identifier));
    const associationPromise = $derived(controller.associationPromise);
    const titles = $derived(controller.titles);
    // @CLAUDE 
    let pageTitle = $state("Association");
    $effect(() => {
        pageTitle = `Association ${identifier}`;
        associationPromise
            .then(association => {
                const asso = association as { denomination_rna?: string; denomination_siren?: string } | undefined;
                const name = asso?.denomination_rna || asso?.denomination_siren;
                if (name) pageTitle = `${name} - Association`;
            })
            .catch(() => (pageTitle = `Erreur - Association ${identifier}`));
    });
    let duplicatesFromRna: string[] | null = $state(null);
    let duplicatesFromSiren: string[] | null = $state(null);

    $effect(() => {
        const unsubscribeDuplicatesFromRna = controller.duplicatesFromRna.subscribe(value => {
            duplicatesFromRna = value;
        });
        const unsubscribeDuplicatesFromSiren = controller.duplicatesFromSiren.subscribe(value => {
            duplicatesFromSiren = value;
        });

        return () => {
            unsubscribeDuplicatesFromRna();
            unsubscribeDuplicatesFromSiren();
        };
    });
    import PageTitle from "$lib/components/PageTitle.svelte";
</script>

<PageTitle title={pageTitle} />
{#await associationPromise}
    <FullPageSpinner description="Chargement de l'association {identifier} en cours ..." />
{:then association}
    {#if duplicatesFromRna?.length}
        <div class="fr-mb-3w">
            <DuplicateAlert duplicates={duplicatesFromRna} />
        </div>
    {/if}
    {#if duplicatesFromSiren?.length}
        <div class="fr-mb-3w">
            <DuplicateAlert duplicates={duplicatesFromSiren} />
        </div>
    {/if}
    <div class="fr-mb-3w">
        <StructureTitle />
    </div>
    <div class="fr-mb-6w">
        <InfosLegales {association} />
    </div>
    <div class="fr-mb-6w">
        <TabsAsso {titles} associationIdentifier={identifier} />
    </div>
{:catch error}
    {#if error.httpCode === 404}
        <DataNotFound />
    {:else if error.httpCode === 422}
        <div class="fr-mb-3w">
            <Alert type="warning" title="Attention">
                Il semblerait que vous cherchiez une entreprise et non une association
            </Alert>
        </div>
    {:else if error.httpCode === 409}
        <div class="fr-mb-3w">
            <Alert type="warning" title="Attention">
                Plusieurs associations ont été trouvées avec cet identifiant, merci d'en utiliser un plus spécifique
            </Alert>
        </div>
    {:else}
        <ErrorAlert message={error.message} />
    {/if}
{/await}
