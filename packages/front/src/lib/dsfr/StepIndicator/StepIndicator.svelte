<script lang="ts">
    import StepIndicatorController from "$lib/dsfr/StepIndicator/StepIndicator.controller";

    interface Props {
        currentStep: number;
        stepsDesc: string[];
    }

    let { currentStep, stepsDesc }: Props = $props();

    const controller = $state(new StepIndicatorController(currentStep, stepsDesc));

    let titleElement: HTMLHeadingElement | undefined = $state();
    let previousStep = currentStep;

    $effect(() => {
        controller.currentStep = currentStep;
        // @CLAUDE: RGAA 7.1 / 12.x: move focus to the new step title so that the change is announced
        if (currentStep !== previousStep) {
            previousStep = currentStep;
            titleElement?.focus();
        }
    });
</script>

<div class="fr-stepper">
    <h2 class="fr-stepper__title" tabindex="-1" bind:this={titleElement}>
        {controller.currentStepTitle}
        <span class="fr-stepper__state">Étape {controller.currentStep} sur {controller.totalSteps}</span>
    </h2>
    <div class="fr-stepper__steps" data-fr-current-step={controller.currentStep} data-fr-steps={controller.totalSteps}>
    </div>
    <p class="fr-stepper__details">
        <span class="fr-text--bold">Étape suivante :</span>
        {controller.nextStepTitle}
    </p>
</div>
