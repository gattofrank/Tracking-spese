import { Config, INCOME, SALDO, Tx } from './model';

export type BankRow = { key: number; date: string; acc: string; desc: string; val: number; income: boolean };
export type Match = { row: BankRow; tx?: Tx };

const D = String.raw`\d{2}\/\d{2}\/\d{4}`;
const iso = (s: string) => `${s.slice(6, 10)}-${s.slice(3, 5)}-${s.slice(0, 2)}`;

/** Parse text copied from the bank's movements page (two dates, description, signed amount in €). */
export function parseBank(text: string): BankRow[] {
    const re = new RegExp(`(${D})\\s*(${D})?\\s*((?:(?!${D})[\\s\\S])*?)\\s*([−+\\-–])\\s*(\\d{1,3}(?:\\.\\d{3})*,\\d{2})\\s*€`, 'g');
    const out: BankRow[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
        const a = iso(m[1]);
        const b = m[2] ? iso(m[2]) : a;
        out.push({
            key: out.length,
            date: a < b ? a : b,
            acc: a < b ? b : a,
            desc: m[3].replace(/Rateizzabile/gi, '').replace(/\s+/g, ' ').trim(),
            val: Number(m[5].replace(/\./g, '').replace(',', '.')),
            income: m[4] === '+',
        });
    }
    return out;
}

/** Same day and month in another year: a likely year typo. */
export const yearTypo = (a: string, b: string) => a.slice(5) === b.slice(5) && a.slice(0, 4) !== b.slice(0, 4);

export const days = (a: string, b: string) => Math.round((Date.parse(a + 'T12:00:00') - Date.parse(b + 'T12:00:00')) / 864e5);

/** One-to-one match by amount and type, app date from 6 days before the operation to 3 days after booking. */
export function matchBank(rows: BankRow[], txs: Tx[]): Match[] {
    const used = new Set<number>();
    const pool = txs.filter((t) => t.bucket !== SALDO);
    return [...rows]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((row) => {
            let best: Tx | undefined;
            let bs = Infinity;
            for (const t of pool) {
                if (used.has(t.id) || (t.bucket === INCOME) !== row.income || Math.abs(t.val - row.val) > 0.005) continue;
                if (days(t.date, row.date) < -6 || days(t.date, row.acc) > 3) continue;
                const sc = Math.abs(days(t.date, row.date)) + (t.ver ? 0.5 : 0);
                if (sc < bs) {
                    bs = sc;
                    best = t;
                }
            }
            if (best) used.add(best.id);
            return { row, tx: best };
        });
}

/** Entries in the app, inside the pasted period, that no bank row matched. */
export function appOnly(matches: Match[], txs: Tx[]) {
    if (!matches.length) return [];
    const used = new Set(matches.filter((m) => m.tx).map((m) => (m.tx as Tx).id));
    const lo = matches.reduce((a, m) => (m.row.date < a ? m.row.date : a), matches[0].row.date);
    const hi = matches.reduce((a, m) => (m.row.date > a ? m.row.date : a), matches[0].row.date);
    return txs.filter((t) => t.bucket !== SALDO && t.bucket !== 'Prelievo' && t.date >= lo && t.date <= hi && !used.has(t.id)).sort((a, b) => a.date.localeCompare(b.date));
}

const RULES: [RegExp, string, string, string][] = [
    [/emolument|stipend/i, INCOME, 'Stipendio', 'Stipendio'],
    [/polizz/i, 'Investimenti', 'Polizza vita', 'Polizza vita'],
    [/omnitel|vodafone/i, 'Telefonia', 'Cellulare Vodafone', 'Vodafone'],
    [/ricarica carta prepagata/i, 'Trasferimenti', 'Carta prepagata', 'Ricarica prepagata'],
    [/commissione|imposta di bollo|canone/i, 'Spesa', 'Banca & bolli', ''],
    [/prelievo/i, 'Prelievo', 'Prelievo', 'Prelievo'],
];

export function suggestFor(row: BankRow, config: Config): { bucket: string; sub: string; det: string } {
    const ok = (b: string, s: string) => (config.cats[b] ?? []).includes(s);
    for (const [re, b, s, det] of RULES) if (re.test(row.desc) && ok(b, s)) return { bucket: b, sub: s, det: det || row.desc };
    if (!row.income) {
        const r = config.recurring.find((x) => !x.variable && Math.abs(x.amount - row.val) < 0.01);
        if (r && ok(r.bucket, r.sub)) return { bucket: r.bucket, sub: r.sub, det: r.label };
    }
    if (row.income) return { bucket: INCOME, sub: ok(INCOME, 'Altro') ? 'Altro' : '', det: row.desc };
    return { bucket: '', sub: '', det: /pagamento\s*-\s*pos/i.test(row.desc) ? '' : row.desc };
}
