<script lang="ts">
    import ActivateAccount from "./ActivateAccount.controller";
    import PasswordErrorAlert from "$lib/components/DefinePassword/PasswordErrorAlert.svelte";
    import MultiStepForm from "$lib/components/MultiStepForm/MultiStepForm.svelte";
    import Spinner from "$lib/components/Spinner.svelte";
    import type { PageProps } from "./$types";

    let { params }: PageProps = $props();
    const token = $derived(params.token);

    const controller = $derived(new ActivateAccount(token));
    const validationTokenStore = $derived(controller.validationTokenStore);

    $effect(() => {
        controller.init();
    });
    import PageTitle from "$lib/components/PageTitle.svelte";
</script>

<PageTitle title="Créer votre compte" />
{#if $validationTokenStore === "waiting"}
    <h1 class="fr-sr-only">Créer votre compte</h1>
    <div class="fr-mb-5w fr-mt-n4w">
        <Spinner />
    </div>
{:else if $validationTokenStore === "invalid"}
    <h1 class="fr-sr-only">Créer votre compte</h1>
    <PasswordErrorAlert error={controller.error} />
{:else}
    <h1>Créer votre compte</h1>

    <MultiStepForm
        steps={controller.steps}
        buildContext={controller.buildContext}
        onSubmit={values => controller.onSubmit(values)}
        submitLabel="Valider l'inscription" />
{/if}
