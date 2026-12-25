import { useState } from 'react';
import { Store } from '../store';
import { Config, expenseBuckets, Recurring, SALDO } from '../model';
import { btn, C, input, label, section, sectionTitle, ToastT } from './ui';
import { CategoryEditor } from './CategoryEditor';
import { Backup } from './Backup';

const parse = (s: string) => Number(String(s).replace(/\s/g, '').replace(',', '.'));
const show = (n: number) => String(n).replace('.', ',');

export function Settings({ store, setToast }: { store: Store; setToast: (t: ToastT) => void }) {
    const { config, saveConfig } = store;
    const buckets = expenseBuckets(config);
    const [bud, setBud] = useState<Record<string, string>>(() => Object.fromEntries(buckets.map((b) => [b, show(config.budgets[b] ?? 0)])));
    const [inc, setInc] = useState(show(config.incomeExpected));

    const saveBudgets = () => {
        const budgets: Record<string, number> = {};
        for (const b of buckets) budgets[b] = Math.max(0, parse(bud[b] ?? '0') || 0);
        const prev = config;
        void saveConfig({ ...config, budgets, incomeExpected: Math.max(0, parse(inc) || 0) });
        setToast({ msg: 'Budget salvati', undo: () => void saveConfig(prev) });
    };

    const setRec = (list: Recurring[]) => void saveConfig({ ...config, recurring: list });

    return (
        <div>
            <h2 style={{ fontSize: 20, margin: '4px 0 12px' }}>Impostazioni</h2>

            <div style={section}>
                <h3 style={sectionTitle}>Budget mensile</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
                    {buckets.map((b) => (
                        <div key={b}>
                            <label style={label} htmlFor={'b-' + b}>
                                {b} (€)
                            </label>
                            <input id={'b-' + b} inputMode="decimal" value={bud[b] ?? ''} onChange={(e) => setBud({ ...bud, [b]: e.target.value })} style={input} />
                        </div>
                    ))}
                    <div>
                        <label style={label} htmlFor="inc">
                            Entrate previste (€)
                        </label>
                        <input id="inc" inputMode="decimal" value={inc} onChange={(e) => setInc(e.target.value)} style={input} />
                    </div>
                </div>
                <button style={{ ...btn('primary'), marginTop: 14 }} onClick={saveBudgets}>
                    Salva budget
                </button>
            </div>

            <div style={section}>
                <h3 style={sectionTitle}>Media passata</h3>
                <div style={{ display: 'flex', gap: 8 }}>
                    {[3, 6, 12].map((n) => (
                        <button
                            key={n}
                            onClick={() => void saveConfig({ ...config, avgMonths: n })}
                            style={{ ...btn(config.avgMonths === n ? 'primary' : 'ghost'), padding: '8px 14px' }}
                        >
                            Ultimi {n} mesi
                        </button>
                    ))}
                </div>
            </div>

            <div style={section}>
                <h3 style={sectionTitle}>Spese ricorrenti</h3>
                {config.recurring.map((r, i) => (
                    <RecRow
                        key={r.id}
                        r={r}
                        config={config}
                        onChange={(nr) => setRec(config.recurring.map((o) => (o.id === r.id ? nr : o)))}
                        onDelete={() => {
                            const prev = config.recurring;
                            setRec(config.recurring.filter((o) => o.id !== r.id));
                            setToast({ msg: `${r.label} rimossa`, undo: () => setRec(prev) });
                        }}
                        last={i === config.recurring.length - 1}
                    />
                ))}
                <button
                    style={{ ...btn('ghost'), marginTop: 12 }}
                    onClick={() => setRec([...config.recurring, { id: 'r' + Date.now(), label: 'Nuova ricorrente', bucket: buckets[0], sub: config.cats[buckets[0]]?.[0] ?? '', day: 1, amount: 0, variable: false }])}
                >
                    Aggiungi ricorrente
                </button>
            </div>

            <CategoryEditor store={store} setToast={setToast} />

            <Backup store={store} setToast={setToast} />
        </div>
    );
}

function RecRow({ r, config, onChange, onDelete, last }: { r: Recurring; config: Config; onChange: (r: Recurring) => void; onDelete: () => void; last: boolean }) {
    const [d, setD] = useState({ ...r, amountS: show(r.amount), dayS: String(r.day) });
    const dirty = d.label !== r.label || d.bucket !== r.bucket || d.sub !== r.sub || d.amountS !== show(r.amount) || d.dayS !== String(r.day) || d.variable !== r.variable;
    const buckets = config.order.filter((b) => b !== SALDO);
    const id = 'rec-' + r.id;
    return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, padding: '12px 0', borderBottom: last ? 'none' : `1px solid ${C.soft}`, alignItems: 'end' }}>
            <div style={{ gridColumn: 'span 2' }}>
                <label style={label} htmlFor={id + 'l'}>Nome</label>
                <input id={id + 'l'} value={d.label} onChange={(e) => setD({ ...d, label: e.target.value })} style={input} />
            </div>
            <div>
                <label style={label} htmlFor={id + 'b'}>Bucket</label>
                <select id={id + 'b'} value={d.bucket} onChange={(e) => setD({ ...d, bucket: e.target.value, sub: config.cats[e.target.value]?.[0] ?? '' })} style={input}>
                    {buckets.map((b) => <option key={b}>{b}</option>)}
                </select>
            </div>
            <div>
                <label style={label} htmlFor={id + 's'}>Sub bucket</label>
                <select id={id + 's'} value={d.sub} onChange={(e) => setD({ ...d, sub: e.target.value })} style={input}>
                    {(config.cats[d.bucket] ?? []).map((s) => <option key={s}>{s}</option>)}
                </select>
            </div>
            <div>
                <label style={label} htmlFor={id + 'd'}>Giorno</label>
                <input id={id + 'd'} inputMode="numeric" value={d.dayS} onChange={(e) => setD({ ...d, dayS: e.target.value })} style={input} />
            </div>
            <div>
                <label style={label} htmlFor={id + 'a'}>Importo (€)</label>
                <input id={id + 'a'} inputMode="decimal" disabled={d.variable} value={d.variable ? '' : d.amountS} placeholder={d.variable ? 'Variabile' : ''} onChange={(e) => setD({ ...d, amountS: e.target.value })} style={input} />
            </div>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14, height: 44 }}>
                <input type="checkbox" checked={d.variable} onChange={(e) => setD({ ...d, variable: e.target.checked })} /> Importo variabile
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
                {dirty && (
                    <button
                        style={{ ...btn('primary'), padding: '8px 12px' }}
                        onClick={() => onChange({ id: r.id, label: d.label.trim() || r.label, bucket: d.bucket, sub: d.sub, day: Math.min(31, Math.max(1, parse(d.dayS) || 1)), amount: parse(d.amountS) || 0, variable: d.variable })}
                    >
                        Salva
                    </button>
                )}
                <button style={{ ...btn('ghost'), padding: '8px 12px', color: C.red }} onClick={onDelete}>
                    Rimuovi
                </button>
            </div>
        </div>
    );
}
