<script lang="ts">
    import { onMount } from "svelte";
    import type { PartialAmountsVsProgramRegionDto } from "../../@types/AmountsVsYear.types";
    import { updateChart } from "./AmountsVsYear.helper";

    interface Props {
        data_all: PartialAmountsVsProgramRegionDto[];
        data_selected: PartialAmountsVsProgramRegionDto[];
    }

    let { data_all, data_selected }: Props = $props();

    let svg: SVGSVGElement = $state();
    const width = 800;
    const height = 400;

    const margin = { top: 80, right: 320, bottom: 40, left: 90 };

    onMount(() => updateChart(svg, data_all, data_selected, width, height, margin));

    $effect(() => {
        updateChart(svg, data_all, data_selected, width, height, margin);
    });
</script>

<!-- RGAA 1.3: the detailed data is available in the table "Montant des subventions que l'Etat a versé" -->
<svg
    bind:this={svg}
    role="img"
    aria-label="Graphique de l'évolution des subventions versées par exercice : tendance globale et tendance de la sélection. Les données détaillées sont disponibles dans le tableau « Montant des subventions que l'Etat a versé »." />
