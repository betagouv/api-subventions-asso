<script lang="ts">
    import { onMount } from "svelte";
    import { ProfileController } from "./Profile.controller";
    import DeleteUser from "./components/DeleteUser.svelte";
    import SignupModule from "./components/SignupModule.svelte";
    import StructureFormStep from "$lib/components/StructureFormStep/StructureFormStep.svelte";
    import Alert from "$lib/dsfr/Alert.svelte";
    import Button from "$lib/dsfr/Button.svelte";
    import Select from "$lib/dsfr/Select.svelte";

    let saveAlertElement = $state();
    let modalCtrlButton = $state();

    const controller = new ProfileController();
    const { deleteError, user, saveStatus, isSubmitBlocked } = controller;

    onMount(() => {
        controller.onMount(saveAlertElement, modalCtrlButton);
        controller.init();
    });
    import PageTitle from "$lib/components/PageTitle.svelte";
</script>

<PageTitle title="Mon compte" />
<div class="fr-grid-row">
    <div class=" fr-col-offset-2 fr-col-8">
        <h1 class="fr-h2">Bienvenue sur votre compte</h1>
        <div class="fr-grid-row">
            <form
                onsubmit={event => {
                    event.preventDefault();
                    controller.onSubmit($user);
                }}
                class="bordered-frame">
                <h2 class="fr-h5">Vos informations de profil</h2>
                <button
                    type="button"
                    aria-label="Ouvrir la modale de sortie sans enregistrement"
                    data-fr-opened="false"
                    hidden
                    aria-controls="fr-modal"
                    bind:this={modalCtrlButton}>
                </button>
                <div bind:this={saveAlertElement}>
                    {#if $saveStatus === "changed"}
                        <Alert type="warning" small={true}>
                            Des champs ont été modifiés, n’oubliez pas d’enregistrer les modifications avant de quitter
                            cette page.
                        </Alert>
                    {:else if $saveStatus === "saved"}
                        <Alert type="success" small={true} role="status">
                            Vos modifications ont bien été enregistrées.
                        </Alert>
                    {:else if $saveStatus === "error"}
                        <Alert type="error" small={true}>
                            Une erreur est survenue lors de l'enregistrement de vos données.
                        </Alert>
                    {/if}
                </div>
                {#if $user}
                    <fieldset class="fr-fieldset fr-mt-6w">
                        <legend class="fr-sr-only">Vos informations personnelles</legend>
                        <SignupModule
                            bind:user={$user!}
                            onchange={() => controller.onChange()}
                            readOnly={!!$user!.proConnectId} />
                    </fieldset>

                    <div class="separator fr-mb-6w fr-mt-4w"></div>

                    <fieldset class="fr-fieldset">
                        <legend class="fr-sr-only">Votre type d'administration</legend>
                        <div
                            class="fr-fieldset__element fr-fieldset__element--inline fr-fieldset__element--inline-grow">
                            <Select
                                options={controller.agentTypeOptions}
                                label="Vous êtes : "
                                bind:selected={$user!.agentType}
                                required={true}
                                onchange={() => controller.onChange()} />
                        </div>
                    </fieldset>
                    <StructureFormStep
                        bind:values={$user!}
                        context={{ agentType: $user?.agentType }}
                        onchange={() => controller.onChange()}
                        onvalid={() => controller.updateValidation(true)}
                        onerror={() => controller.updateValidation(false)} />
                    <Button disabled={$isSubmitBlocked} htmlType="submit">Enregistrer les modifications</Button>
                {/if}
            </form>
        </div>

        <div class="fr-grid-row fr-mt-6w">
            {#if $deleteError}
                <Alert title="La suppression a échouée, veuillez réessayer plus tard ou nous contacter." />
            {/if}
            <DeleteUser onDeleteUser={() => controller.deleteUser()} />
        </div>
    </div>
</div>
