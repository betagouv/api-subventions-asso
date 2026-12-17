export function isValidExercise(year: number) {
    return Number.isInteger(year) && year >= 1000 && year <= 9999;
}

export function sortDepartmentCodes(codes: string[]) {
    return codes.map(code => code.toUpperCase()).sort((a, b) => b.length - a.length);
}

export function getDepartmentCode(communeCode: string | null | undefined, departmentCodes: string[]) {
    const commune = communeCode?.trim().toUpperCase();
    return commune ? (departmentCodes.find(code => commune.startsWith(code)) ?? null) : null;
}

export function normalizeApeCode(apeCode: string | null | undefined) {
    return apeCode?.trim().toUpperCase().replace(".", "") || null;
}

export function normalizeBudgetProgram(program: string | number) {
    const code = String(program).trim();
    return /^\d{1,4}$/.test(code) ? String(Number(code)) : null;
}
