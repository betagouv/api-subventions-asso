<script lang="ts">
    import CentralSubStepController from "./CentralSubStep.controller";
    import AutocompleteSelect from "$lib/components/AutocompleteSelect/AutocompleteSelect.svelte";

    // when we will do validation, the substep will send the conclusion
    // about allowing to submit in this variable that should be bound by the parent

    interface Props {
        // export let valid
        values?: { structure: string };
        onchange?: () => void;
    }

    let { values = $bindable({ structure: "" }), onchange = () => {} }: Props = $props();

    const ctrl = new CentralSubStepController();
    const { options } = ctrl;

    ctrl.init();
</script>

<fieldset class="fr-fieldset">
    <legend class="fr-sr-only">Votre structure</legend>
    <div class="fr-fieldset__element">
        <AutocompleteSelect
            options={$options}
            bind:value={values.structure}
            label="Dans quelle administration centrale travaillez-vous ?"
            {onchange}
            placeholder="Ex : DIHAL" />
    </div>
</fieldset>
