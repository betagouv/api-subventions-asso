import type { ChorusSiretPayment } from "../../adapters/outputs/db/providers/chorus/chorus.adapter";
import { normalizeBudgetProgram } from "./territory-search-codes";

type AnnualFunding = {
    statePaidCents: number;
    programs: Map<string | null, { paidCents: number; engagementIds: Set<string> }>;
};

export async function readAnnualChorusFunding(payments: AsyncIterable<ChorusSiretPayment>) {
    const fundingBySiret = new Map<string, AnnualFunding>();
    for await (const payment of payments) {
        if (typeof payment.montant !== "number") continue;
        const cents = Math.round(payment.montant * 100);
        if (!Number.isSafeInteger(cents)) continue;

        let funding = fundingBySiret.get(payment.siret);
        if (!funding) {
            funding = { statePaidCents: 0, programs: new Map() };
            fundingBySiret.set(payment.siret, funding);
        }
        funding.statePaidCents += cents;
        const code = normalizeBudgetProgram(payment.codeDomaineFonctionnel?.split("-")[0] ?? "");
        const program = funding.programs.get(code) ?? { paidCents: 0, engagementIds: new Set<string>() };
        funding.programs.set(code, program);
        program.paidCents += cents;
        const ej = payment.ej?.trim();
        if (ej && ej !== "#" && ej.toUpperCase() !== "N/A") program.engagementIds.add(ej);
    }

    for (const [siret, funding] of fundingBySiret) {
        if (funding.statePaidCents <= 0) fundingBySiret.delete(siret);
    }
    return fundingBySiret;
}

export function toSearchFunding({ statePaidCents, programs }: AnnualFunding) {
    const statePrograms = Array.from(programs, ([code, { paidCents, engagementIds }]) => ({
        code,
        paidCents,
        engagementIds: [...engagementIds],
    }));
    return { statePaidCents, statePrograms };
}
