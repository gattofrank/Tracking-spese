/** inSaldo: entered after a balance check but already included in that verified balance. */
export type Tx = { id: number; date: string; bucket: string; sub: string; det: string; val: number; inSaldo?: boolean; ver?: boolean };

export type Recurring = {
    id: string;
    label: string;
    bucket: string;
    sub: string;
    day: number;
    amount: number;
    variable: boolean;
};

export type Config = {
    cats: Record<string, string[]>;
    order: string[];
    budgets: Record<string, number>;
    incomeExpected: number;
    recurring: Recurring[];
    avgMonths: number;
};

export const INCOME = 'Entrate';
export const SALDO = 'Saldo';

export const DEFAULT_CONFIG: Config = {
    order: ['Spesa', 'Casa', 'Investimenti', 'Rate/Debiti', 'Telefonia', 'Uscite', 'Prelievo', 'Veicoli', 'Trasferimenti', 'Entrate', 'Saldo'],
    cats: {
        Spesa: ['Alimentare', 'Fotografia', 'Sigarette', 'Vestiti', 'Medicinali', 'Casa & arredo', 'Viaggi', 'Regali', 'Sport', 'Abbonamenti', 'Cura personale', 'Banca & bolli', 'Altro'],
        Casa: ['Affitto', 'Acqua', 'Luce', 'Gas', 'Tasse varie', 'Altro'],
        Investimenti: ['Piano accumulo', 'Polizza vita', 'Riscatto anni universitari', 'Altro'],
        'Rate/Debiti': ['Finanziamento moto', 'Altro'],
        Telefonia: ['Itunes', 'Cellulare Vodafone', 'SIM Very', 'Altro'],
        Uscite: ['Pranzo', 'Cena', 'Colazione', 'Aperitivo', 'Birra', 'Drink post cena', 'Bar & snack', 'Altro'],
        Prelievo: ['Prelievo'],
        Veicoli: ['Benzina auto', 'Benzina moto', 'Meccanico auto', 'Meccanico moto', 'Tagliando auto', 'Tagliando moto', 'Telepass', 'Parcheggio', 'Altro'],
        Trasferimenti: ['Revolut', 'Carta prepagata', 'Giroconti', 'Carta di credito', 'Famiglia'],
        Entrate: ['Stipendio', 'Rimborsi', 'Altro'],
        Saldo: ['Saldo'],
    },
    budgets: {
        Spesa: 500,
        Casa: 150,
        Investimenti: 565.03,
        'Rate/Debiti': 0,
        Telefonia: 100,
        Uscite: 200,
        Prelievo: 0,
        Veicoli: 267,
        Trasferimenti: 0,
    },
    incomeExpected: 2400,
    avgMonths: 6,
    recurring: [
        { id: 'r1', label: 'Piano accumulo 1', bucket: 'Investimenti', sub: 'Piano accumulo', day: 8, amount: 150, variable: false },
        { id: 'r6', label: 'Piano accumulo 2', bucket: 'Investimenti', sub: 'Piano accumulo', day: 8, amount: 150, variable: false },
        { id: 'r2', label: 'iTunes', bucket: 'Telefonia', sub: 'Itunes', day: 13, amount: 2.99, variable: false },
        { id: 'r3', label: 'Vodafone', bucket: 'Telefonia', sub: 'Cellulare Vodafone', day: 17, amount: 8, variable: true },
        { id: 'r4', label: 'Polizza vita', bucket: 'Investimenti', sub: 'Polizza vita', day: 20, amount: 152.77, variable: false },
        { id: 'r5', label: 'Riscatto anni universitari', bucket: 'Investimenti', sub: 'Riscatto anni universitari', day: 30, amount: 113.9, variable: false },
    ],
};

export const isExpense = (b: string) => b !== INCOME && b !== SALDO;
export const expenseBuckets = (c: Config) => c.order.filter(isExpense);

const eur = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });
const eur0 = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const fmt = (n: number) => eur.format(Number.isFinite(n) ? n : 0);
export const fmt0 = (n: number) => eur0.format(Number.isFinite(n) ? n : 0);

export const monthKey = (d: string) => d.slice(0, 7);
export const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const addMonths = (mk: string, n: number) => {
    const [y, m] = mk.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
export const daysIn = (mk: string) => {
    const [y, m] = mk.split('-').map(Number);
    return new Date(y, m, 0).getDate();
};
const monthFmt = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' });
const monthShort = new Intl.DateTimeFormat('it-IT', { month: 'short', year: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
export const monthLabel = (mk: string) => {
    const s = monthFmt.format(new Date(mk + '-01T12:00:00'));
    return s.charAt(0).toUpperCase() + s.slice(1);
};
export const monthShortLabel = (mk: string) => monthShort.format(new Date(mk + '-01T12:00:00'));
export const dayLabel = (d: string) => dayFmt.format(new Date(d + 'T12:00:00'));

/** Balance = latest Saldo checkpoint + flows recorded after it. */
export function currentBalance(txs: Tx[]) {
    let anchor: Tx | undefined;
    for (const t of txs) {
        if (t.bucket !== SALDO) continue;
        if (!anchor || t.date > anchor.date || (t.date === anchor.date && t.id > anchor.id)) anchor = t;
    }
    if (!anchor) return { balance: 0, anchor: undefined as Tx | undefined };
    let bal = anchor.val;
    for (const t of txs) {
        if (t.id <= anchor.id || t.bucket === SALDO || t.inSaldo) continue;
        bal += t.bucket === INCOME ? t.val : -t.val;
    }
    return { balance: bal, anchor };
}

export type MonthAgg = { exp: number; inc: number; byBucket: Record<string, number>; bySub: Record<string, number> };

export function aggregate(txs: Tx[]) {
    const m: Record<string, MonthAgg> = {};
    for (const t of txs) {
        if (t.bucket === SALDO) continue;
        const k = monthKey(t.date);
        const a = (m[k] ??= { exp: 0, inc: 0, byBucket: {}, bySub: {} });
        if (t.bucket === INCOME) a.inc += t.val;
        else a.exp += t.val;
        a.byBucket[t.bucket] = (a.byBucket[t.bucket] ?? 0) + t.val;
        const sk = t.bucket + '|' + t.sub;
        a.bySub[sk] = (a.bySub[sk] ?? 0) + t.val;
    }
    return m;
}

/** Average of the N months before mk (months without data count as 0 only after the first recorded month). */
export function trailingAvg(agg: Record<string, MonthAgg>, mk: string, n: number, pick: (a: MonthAgg) => number) {
    let sum = 0;
    let cnt = 0;
    for (let i = 1; i <= n; i++) {
        const k = addMonths(mk, -i);
        const a = agg[k];
        if (!a) continue;
        sum += pick(a);
        cnt++;
    }
    return cnt ? sum / cnt : 0;
}

/** Average share of the monthly spend already spent at each day fraction (0..1), from the last 12 complete months. */
export function progressionCurve(txs: Tx[], mk: string) {
    const months: string[] = [];
    for (let i = 1; i <= 12; i++) months.push(addMonths(mk, -i));
    const set = new Set(months);
    const byMonth: Record<string, { day: number; v: number }[]> = {};
    for (const t of txs) {
        if (!isExpense(t.bucket)) continue;
        const k = monthKey(t.date);
        if (!set.has(k)) continue;
        (byMonth[k] ??= []).push({ day: Number(t.date.slice(8, 10)), v: t.val });
    }
    const steps = 20;
    const curve = new Array(steps + 1).fill(0);
    let used = 0;
    for (const k of Object.keys(byMonth)) {
        const rows = byMonth[k];
        const tot = rows.reduce((s, r) => s + r.v, 0);
        if (tot <= 0) continue;
        const dim = daysIn(k);
        used++;
        for (let s = 0; s <= steps; s++) {
            const lim = (s / steps) * dim;
            curve[s] += rows.filter((r) => r.day <= lim).reduce((a, r) => a + r.v, 0) / tot;
        }
    }
    return used ? curve.map((c) => c / used) : curve.map((_, s) => s / steps);
}

export function shareAt(curve: number[], p: number) {
    const steps = curve.length - 1;
    const x = Math.min(Math.max(p, 0), 1) * steps;
    const i = Math.floor(x);
    if (i >= steps) return curve[steps];
    return curve[i] + (curve[i + 1] - curve[i]) * (x - i);
}

/** Average spend of the N months before mk, counting only days up to the same fraction p of the month. */
export function avgToDate(txs: Tx[], mk: string, n: number, p: number) {
    const sums = new Map<string, number>();
    for (let i = 1; i <= n; i++) sums.set(addMonths(mk, -i), 0);
    const seen = new Set<string>();
    for (const t of txs) {
        const k = monthKey(t.date);
        if (!sums.has(k) || t.bucket === SALDO) continue;
        seen.add(k);
        if (!isExpense(t.bucket)) continue;
        if (Number(t.date.slice(8, 10)) <= p * daysIn(k)) sums.set(k, (sums.get(k) ?? 0) + t.val);
    }
    if (!seen.size) return 0;
    let s = 0;
    for (const k of seen) s += sums.get(k) ?? 0;
    return s / seen.size;
}

/** Median, over the N previous months with data, of what was spent after the same fraction p of the month. */
export function restOfMonth(txs: Tx[], mk: string, n: number, p: number) {
    const sums = new Map<string, number>();
    for (let i = 1; i <= n; i++) sums.set(addMonths(mk, -i), 0);
    const seen = new Set<string>();
    for (const t of txs) {
        const k = monthKey(t.date);
        if (!sums.has(k) || t.bucket === SALDO) continue;
        seen.add(k);
        if (!isExpense(t.bucket)) continue;
        if (Number(t.date.slice(8, 10)) > p * daysIn(k)) sums.set(k, (sums.get(k) ?? 0) + t.val);
    }
    const v = [...seen].map((k) => sums.get(k) ?? 0).sort((a, b) => a - b);
    if (!v.length) return 0;
    const h = Math.floor(v.length / 2);
    return v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2;
}

const isoShift = (d: string, days: number) => {
    const x = new Date(d + 'T12:00:00');
    x.setDate(x.getDate() + days);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** Bank-check bookmark: latest verified date, where to restart, unverified entries left behind it. */
export function verBookmark(txs: Tx[]) {
    let last = '';
    for (const t of txs) if (t.ver && t.bucket !== SALDO && t.date > last) last = t.date;
    if (!last) return null;
    const from = isoShift(last, -4);
    const win = isoShift(last, -30);
    const behind = txs.filter((t) => !t.ver && t.bucket !== SALDO && t.date <= last && t.date >= win).length;
    const after = txs.filter((t) => !t.ver && t.bucket !== SALDO && t.date > last).length;
    return { last, from, behind, after };
}

/** Recurring occurrences of this month and the previous `back` months with no matching entry within ±7 days. */
export function pendingRecurring(txs: Tx[], rec: Recurring[], today: string, back = 2) {
    const out: { r: Recurring; date: string; future: boolean }[] = [];
    const mk = monthKey(today);
    const used = new Set<number>();
    for (const r of rec) {
        for (let i = back; i >= 0; i--) {
            const m = addMonths(mk, -i);
            const date = `${m}-${String(Math.min(r.day, daysIn(m))).padStart(2, '0')}`;
            const lo = isoShift(date, -7);
            const hi = isoShift(date, 7);
            const hit = txs.find((t) => !used.has(t.id) && t.bucket === r.bucket && t.sub === r.sub && t.date >= lo && t.date <= hi);
            if (hit) used.add(hit.id);
            else out.push({ r, date, future: date > today });
        }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Suggest bucket/sub for a detail text from past entries. */
export function buildDetailIndex(txs: Tx[]) {
    const idx = new Map<string, { det: string; count: Record<string, number>; last: string }>();
    for (const t of txs) {
        if (!t.det || t.bucket === SALDO) continue;
        const k = t.det.toLowerCase();
        const e = idx.get(k) ?? { det: t.det, count: {}, last: t.date };
        const c = t.bucket + '|' + t.sub;
        e.count[c] = (e.count[c] ?? 0) + 1;
        if (t.date >= e.last) {
            e.last = t.date;
            e.det = t.det;
        }
        idx.set(k, e);
    }
    return [...idx.values()].map((e) => {
        const best = Object.entries(e.count).sort((a, b) => b[1] - a[1])[0][0];
        const [bucket, sub] = best.split('|');
        const n = Object.values(e.count).reduce((a, b) => a + b, 0);
        return { det: e.det, bucket, sub, n, last: e.last };
    });
}

export const tokens = (s: string) =>
    s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3);

export function matchesName(det: string, name: string) {
    const a = tokens(det);
    const b = tokens(name);
    return b.some((w) => a.some((x) => x.startsWith(w.slice(0, Math.max(4, w.length - 2))) || w.startsWith(x.slice(0, Math.max(4, x.length - 2)))));
}
