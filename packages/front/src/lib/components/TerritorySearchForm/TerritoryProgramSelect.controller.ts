import type { TerritorySearchCriteria, TerritorySearchProgramsDto } from "dto";
import Store from "$lib/core/Store";
import type { MultiSelectOption } from "$lib/components/MultiSelect/MultiSelect.controller";
import { toProgramOptions } from "$lib/resources/territory-search/territory-search.helper";
import territorySearchPort from "$lib/resources/territory-search/territory-search.port";

export default class TerritoryProgramSelectController {
    readonly options = new Store<MultiSelectOption[]>([]);
    readonly status = new Store<"idle" | "loading" | "ready" | "error">("idle");
    private labels = new Map<string, string>();

    getSelectablePrograms(options: MultiSelectOption[], programs: string[]) {
        const missing = programs.filter(code => !options.some(program => program.value === code));
        return [...options, ...missing.map(code => ({ value: code, label: this.labels.get(code) ?? code }))];
    }

    reset() {
        this.options.set([]);
        this.status.set("idle");
    }

    load(criteria: TerritorySearchCriteria, pending?: Promise<TerritorySearchProgramsDto | null>) {
        const request = new AbortController();
        this.status.set("loading");

        const loadPrograms = async () => {
            try {
                const result = await (pending ?? territorySearchPort.programs(criteria, request.signal));
                if (request.signal.aborted || !result) return;
                const options = toProgramOptions(result.availablePrograms);
                for (const { value, label } of options) this.labels.set(value, label);
                this.options.set(options);
                this.status.set("ready");
            } catch {
                if (!request.signal.aborted) this.status.set("error");
            }
        };

        const timer = pending ? undefined : setTimeout(loadPrograms, 250);
        if (pending) void loadPrograms();
        return () => {
            clearTimeout(timer);
            request.abort();
        };
    }
}
