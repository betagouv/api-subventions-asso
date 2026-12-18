<script lang="ts">
    import WelcomeForm from "./components/WelcomeForm/WelcomeForm.svelte";
    import ResumeForm from "./components/ResumeForm/ResumeForm.svelte";
    import Step1 from "./components/Step1/Step1.svelte";
    import { onMount } from "svelte";
    import { DepositScdlController } from "./DepositScdl.controller";
    import Step2 from "./components/Step2/Step2.svelte";
    import Spinner from "$lib/components/Spinner.svelte";
    import Step3 from "./components/Step3/Step3.svelte";
    import Step4 from "./components/Step4/Step4.svelte";
    import StepIndicator from "$lib/dsfr/StepIndicator/StepIndicator.svelte";

    const stepComponents = { 1: Step1, 2: Step2, 3: Step3, 4: Step4 };

    const ctrl = new DepositScdlController(stepComponents);
    const { currentStep, currentView, currentStepComponent, stepsDesc, currentLoadingMessage, isLoading } = ctrl;

    const pageTitle = $derived(
        $currentView === "form" && $currentStep
            ? `Étape ${$currentStep} sur ${stepsDesc.length} - Dépôt de données SCDL`
            : "Dépôt de données SCDL",
    );

    onMount(async () => {
        await ctrl.onMount();
    });
    import PageTitle from "$lib/components/PageTitle.svelte";
</script>

<PageTitle title={pageTitle} />
<div>
    <div class="fr-container">
        <div class="fr-grid-row fr-grid-row--center">
            {#if $currentView === "welcome"}
                <WelcomeForm start={() => ctrl.startNewForm()} />
            {:else if $currentView === "resume"}
                <ResumeForm resume={() => ctrl.resumeForm()} restart={() => ctrl.restartNewForm()} />
            {:else if $currentView === "form" && $currentStep}
                {@const SvelteComponent = $currentStepComponent}
                <div class="fr-col-12 fr-col-lg-10">
                    <h1 class="fr-sr-only">Dépôt de données au format SCDL</h1>
                    <div class="fr-mb-6v">
                        <StepIndicator currentStep={$currentStep} {stepsDesc}></StepIndicator>
                    </div>
                    <div class="form-container">
                        {#key $currentStep}
                            <SvelteComponent
                                nextStep={() => ctrl.nextStep()}
                                prevStep={() => ctrl.prevStep()}
                                resumeForm={() => ctrl.resumeForm()}
                                loading={message => ctrl.loading(message)}
                                endLoading={() => ctrl.endLoading()}
                                restartNewForm={() => ctrl.restartNewForm()} />
                        {/key}

                        {#if $isLoading}
                            <div class="loading-overlay">
                                <Spinner description={$currentLoadingMessage} />
                            </div>
                        {/if}
                    </div>
                </div>
            {/if}
        </div>
    </div>
</div>

<style>
    .form-container {
        position: relative;
    }

    .loading-overlay {
        pointer-events: auto;
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background-color: white;
        display: flex;
        justify-content: center;
        align-items: flex-start;
        z-index: 1000;
    }
</style>
