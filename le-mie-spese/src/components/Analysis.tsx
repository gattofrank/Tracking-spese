import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Store } from '../store';
import { addMonths, aggregate, currentBalance, expenseBuckets, fmt0, monthKey, monthShortLabel, SALDO, todayISO } from '../model';
import { C, num, section, sectionTitle } from './ui';

const PALETTE = ['#0F5C5A', '#C2410C', '#4F46E5', '#7C3AED', '#0369A1', '#A16207', '#BE185D', '#15803D', '#64748B', '#9F1239', '#0E7490'];
const tip = (v: number | string) => fmt0(Number(v));
const mlabels = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

export function Analysis({ store, month }: { store: Store; month: string }) {
    const { txs, config } = store;
    const agg = useMemo(() => aggregate(txs), [txs]);
    const buckets = expenseBuckets(config);
    const year = month.slice(0, 4);
    const prevYear = String(Number(year) - 1);

    const last12 = useMemo(() => {
        const out: Record<string, number | string>[] = [];
        for (let i = 11; i >= 0; i--) {
            const k = addMonths(month, -i);
            const row: Record<string, number | string> = { m: monthShortLabel(k) };
            for (const b of buckets) row[b] = Math.round(agg[k]?.byBucket[b] ?? 0);
            out.push(row);
        }
        return out;
    }, [agg, month, buckets]);

    const yoy = mlabels.map((l, i) => {
        const mm = String(i + 1).padStart(2, '0');
        return { m: l, [year]: Math.round(agg[`${year}-${mm}`]?.exp ?? 0), [prevYear]: Math.round(agg[`${prevYear}-${mm}`]?.exp ?? 0) };
    });

    const saldo = useMemo(() => {
        const byM: Record<string, number> = {};
        const s = txs.filter((t) => t.bucket === SALDO).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
        for (const t of s) byM[monthKey(t.date)] = t.val;
        const keys = Object.keys(byM).sort().slice(-24);
        const pts = keys.map((k) => ({ m: monthShortLabel(k), v: Math.round(byM[k]) }));
        const now = monthKey(todayISO());
        pts.push({ m: 'Oggi', v: Math.round(currentBalance(txs).balance) });
        void now;
        return pts;
    }, [txs]);

    const split = useMemo(() => {
        const tot: Record<string, number> = {};
        for (const k of Object.keys(agg)) if (k.startsWith(year)) for (const b of buckets) tot[b] = (tot[b] ?? 0) + (agg[k].byBucket[b] ?? 0);
        const sum = Object.values(tot).reduce((a, b) => a + b, 0);
        return { rows: buckets.map((b) => ({ b, v: tot[b] ?? 0 })).sort((a, b) => b.v - a.v), sum };
    }, [agg, year, buckets]);

    const axis = { fontSize: 11, fill: C.muted };

    return (
        <div>
            <h2 style={{ fontSize: 20, margin: '4px 0 12px' }}>Analisi</h2>

            <div style={section}>
                <h3 style={sectionTitle}>Spese degli ultimi 12 mesi</h3>
                <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                        <BarChart data={last12} margin={{ left: -10, right: 4 }}>
                            <CartesianGrid stroke={C.soft} vertical={false} />
                            <XAxis dataKey="m" tick={axis} />
                            <YAxis tick={axis} />
                            <Tooltip formatter={tip} />
                            <Legend wrapperStyle={{ fontSize: 12 }} />
                            {buckets.map((b, i) => (
                                <Bar key={b} dataKey={b} stackId="a" fill={PALETTE[i % PALETTE.length]} />
                            ))}
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div style={section}>
                <h3 style={sectionTitle}>
                    Spese {year} rispetto al {prevYear}
                </h3>
                <div style={{ width: '100%', height: 240 }}>
                    <ResponsiveContainer>
                        <LineChart data={yoy} margin={{ left: -10, right: 4 }}>
                            <CartesianGrid stroke={C.soft} vertical={false} />
                            <XAxis dataKey="m" tick={axis} />
                            <YAxis tick={axis} />
                            <Tooltip formatter={tip} />
                            <Legend wrapperStyle={{ fontSize: 12 }} />
                            <Line type="monotone" dataKey={year} stroke={C.accent} strokeWidth={2.5} dot={false} />
                            <Line type="monotone" dataKey={prevYear} stroke="#9AA0A6" strokeWidth={2} dot={false} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div style={section}>
                <h3 style={sectionTitle}>Andamento del saldo</h3>
                <div style={{ width: '100%', height: 220 }}>
                    <ResponsiveContainer>
                        <LineChart data={saldo} margin={{ left: 0, right: 4 }}>
                            <CartesianGrid stroke={C.soft} vertical={false} />
                            <XAxis dataKey="m" tick={axis} />
                            <YAxis tick={axis} domain={['auto', 'auto']} />
                            <Tooltip formatter={tip} />
                            <Line type="monotone" dataKey="v" name="Saldo" stroke={C.accent} strokeWidth={2.5} dot={{ r: 2 }} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div style={section}>
                <h3 style={sectionTitle}>
                    Ripartizione {year} · <span style={num}>{fmt0(split.sum)}</span>
                </h3>
                {split.rows.map((r, i) => (
                    <div key={r.b} style={{ padding: '6px 0' }}>
                        <div style={{ display: 'flex', fontSize: 14, marginBottom: 4 }}>
                            <span style={{ flex: 1 }}>{r.b}</span>
                            <span style={{ ...num, fontWeight: 600 }}>{fmt0(r.v)}</span>
                            <span style={{ ...num, width: 52, textAlign: 'right', color: C.muted }}>{split.sum ? Math.round((r.v / split.sum) * 100) : 0}%</span>
                        </div>
                        <div style={{ height: 6, background: C.soft, borderRadius: 3 }}>
                            <div style={{ width: `${split.sum ? (r.v / split.sum) * 100 : 0}%`, height: '100%', background: PALETTE[buckets.indexOf(r.b) % PALETTE.length], borderRadius: 3 }} />
                        </div>
                        {void i}
                    </div>
                ))}
            </div>
        </div>
    );
}
