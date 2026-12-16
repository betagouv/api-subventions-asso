<script lang="ts">
    import { onMount } from "svelte";
    import type { AmountsVsProgramRegionDto } from "dto";
    import { createHistoAmountsVsRegionYear } from "./HistoAmountsVsRegionYear.helper";
    import { HistoAmountsVsRegionYearController } from "./HistoAmountsVsRegionYear.controller";

    interface Props {
        elements: AmountsVsProgramRegionDto[];
    }

    let { elements }: Props = $props();

    let svg: SVGSVGElement = $state();
    const width = 1300;
    const height = 500;

    const margin = { top: 80, right: 320, bottom: 110, left: 90 };

    const controller = new HistoAmountsVsRegionYearController(elements);
    const { dataHisto } = controller;

    onMount(() => createHistoAmountsVsRegionYear(svg, dataHisto, width, height, margin));

    $effect(() => {
        createHistoAmountsVsRegionYear(svg, dataHisto, width, height, margin);
    });
</script>

<!-- RGAA 1.3: the detailed data is available in the table "Montant des subventions que l'Etat a versé" -->
<svg
    bind:this={svg}
    role="img"
    aria-label="Histogramme de l'évolution des subventions versées par exercice selon la société de rattachement comptable. Les données détaillées sont disponibles dans le tableau « Montant des subventions que l'Etat a versé »." />
