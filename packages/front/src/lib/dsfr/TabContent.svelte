<script lang="ts">
    import { on } from "svelte/events";
    import type { Snippet } from "svelte";

    let {
        selected,
        index,
        children,
        onDisclose,
    }: { selected: boolean; index: number; children?: Snippet; onDisclose?: () => void } = $props();

    function listenForDisclosure(panel: HTMLElement) {
        const stop = on(panel, "dsfr.disclose", event => {
            if (event.target === panel) onDisclose?.();
        });
        return { destroy: stop };
    }
</script>

<div
    use:listenForDisclosure
    id={`tabpanel-${index}-panel`}
    class={`fr-tabs__panel fr-tabs__panel--${selected ? "selected" : ""} background-default`}
    role="tabpanel"
    aria-labelledby={`tabpanel-${index}`}
    tabindex="0">
    {@render children?.()}
</div>
