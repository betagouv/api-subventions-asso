<script lang="ts">
    import { onMount } from "svelte";

    import Spinner from "../Spinner.svelte";
    import ErrorAlert from "../ErrorAlert.svelte";
    import DataNotFound from "../DataNotFound.svelte";
    import { DocumentsController } from "./Documents.controller";
    import Alert from "$lib/dsfr/Alert.svelte";
    import type { ResourceType } from "$lib/types/ResourceType";
    import type AssociationEntity from "$lib/resources/associations/entities/AssociationEntity";
    import { currentIdentifiers } from "$lib/store/association.store";
    import DownloadButton from "$lib/components/Documents/components/DownloadButton.svelte";
    import DocumentSection from "$lib/components/Documents/components/DocumentSection.svelte";

    interface Props {
        // TODO: replace unknown with EstablishmentEntity when created | linked to #2078
        resource: AssociationEntity | unknown;
        resourceType?: ResourceType;
    }

    let { resource, resourceType = "association" }: Props = $props();

    const controller = $derived(new DocumentsController(resourceType, resource, $currentIdentifiers));
    const documentsPromise = $derived(controller.documentsPromise);
    const zipPromise = $derived(controller.zipPromise);
    const selectedDocsOrNull = $derived(controller.selectedDocsOrNull);
    let element: HTMLElement = $state()!;

    onMount(() => {
        controller.element = element;
        controller.onMount();
    });
</script>

<div bind:this={element}>
    <h2 class="fr-sr-only">Pièces administratives pour {controller.resourceNameWithDemonstrative}</h2>
    {#await $documentsPromise}
        <Spinner description="Chargement des pièces administratives en cours ..." />
    {:then documents}
        {#if documents?.some}
            <Alert type="info" title="État des fichiers">
                Certains fichiers peuvent être erronés selon la manière dont ils ont été renseignés auprès de nos
                fournisseurs de données.
            </Alert>

            {#await $zipPromise}
                <Alert type="info" title="Le téléchargement des fichiers va démarrer d’ici à 8 secondes." />
            {/await}

            <div class="fr-grid-row fr-mb-1w fr-mt-6w">
                <div class="fr-ml-auto">
                    <DownloadButton
                        docsStore={controller.flatSelectedDocs}
                        ondownload={() => controller.download()}
                        onreset={() => controller.resetSelection()} />
                </div>
            </div>

            <div class="fr-sr-only">
                Ci-dessous une liste de documents liés à {controller.resourceNameWithDemonstrative}. Chaque document est
                associée à une case à cocher qui sélectionne le document pour un téléchargement groupé sous forme de
                zip, et, si le document n'est pas sélectionné, d'un lien de téléchargement pour le document seul.
            </div>

            <DocumentSection
                documents={documents.assoDocs}
                title="Pièces provenant de l’INSEE et du RNA"
                bind:selectedDocs={$selectedDocsOrNull.assoDocs} />

            <div class="fr-mt-6w"></div>

            <DocumentSection
                documents={documents.estabDocs}
                title="Pièces complémentaires déposées par l’établissement secondaire"
                bind:selectedDocs={$selectedDocsOrNull.estabDocs} />

            <div class="fr-mt-6w"></div>

            <DocumentSection
                documents={documents.headDocs}
                title="Pièces complémentaires déposées par l’établissement siège"
                bind:selectedDocs={$selectedDocsOrNull.headDocs} />

            <div class="fr-grid-row fr-mb-1w fr-mt-6w">
                <div class="fr-ml-auto">
                    <DownloadButton
                        docsStore={controller.flatSelectedDocs}
                        ondownload={() => controller.download()}
                        onreset={() => controller.resetSelection()} />
                </div>
            </div>
        {:else}
            <DataNotFound
                content="Nous sommes désolés, nous n'avons trouvé aucun document sur {controller.resourceNameWithDemonstrative}" />
        {/if}
    {:catch error}
        {#if error.request && error.request.status === 404}
            <DataNotFound
                content="Nous sommes désolés, nous n'avons trouvé aucun document sur {controller.resourceNameWithDemonstrative}" />
        {:else}
            <ErrorAlert message={error.message} />
        {/if}
    {/await}
</div>
