export type MultiSelectOption = { value: string; label: string };

function normalize(text: string) {
    return text
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase()
        .trim();
}

export default class MultiSelectController {
    static filterOptions(options: MultiSelectOption[], query: string): MultiSelectOption[] {
        const searched = normalize(query);
        if (!searched) return options;
        return options.filter(option => normalize(`${option.value} ${option.label}`).includes(searched));
    }

    static getSelectedOptions(options: MultiSelectOption[], selected: string[]): MultiSelectOption[] {
        return options.filter(option => selected.includes(option.value));
    }

    static getButtonLabel(options: MultiSelectOption[], selected: string[], allLabel: string): string {
        const selectedOptions = MultiSelectController.getSelectedOptions(options, selected);
        if (!selectedOptions.length) return allLabel;
        if (selectedOptions.length === 1) return selectedOptions[0].label;
        return `${selectedOptions.length} sélectionnés`;
    }

    static toggle(selected: string[], value: string): string[] {
        return selected.includes(value) ? selected.filter(item => item !== value) : [...selected, value];
    }
}
