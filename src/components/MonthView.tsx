import { useMemo, useState } from 'react';
import { Store } from '../store';
import {
    addMonths, aggregate, avgToDate, currentBalance, pendingRecurring, daysIn, dayLabel, expenseBuckets, fmt, fmt0, INCOME, monthKey, monthLabel, Recurring, restOfMonth, SALDO, todayISO, trailingAvg, Tx,
} from '../model';
import { TxDraft } from './TxSheet';
import { TxRow } from './TxRow';
import { VerBookmark } from './VerBookmark';
import { Bar, btn, C, Icon, input, num, section, sectionTitle, ToastT } from './ui';

export function MonthView({
    store, month, setMonth, onNew, onEdit, setToast, onReconcile,
}: {
    store: Store;
    onReconcile: () => void;
    month: string;
    setMonth: (m: string) => void;
    onNew: (p?: Partial<TxDraft>) => void;
    onEdit: (t: Tx) => void;
    setToast: (t: ToastT) => void;
}) {
    const { txs, config } = store;
    const today = todayISO();
    const thisMonth = monthKey(today);
    const agg = useMemo(() => aggregate(txs), [txs]);
    const { balance, anchor } = useMemo(() => currentBalance(txs), [txs]);
    const [open, setOpen] = useState<string | null>(null);
    const [verify, setVerify] = useState<string | null>(null);

    const cur = agg[month] ?? { exp: 0, inc: 0, byBucket: {}, bySub: {} };
    const buckets = expenseBuckets(config);
    const budgetTot = buckets.reduce((s, b) => s + (config.budgets[b] ?? 0), 0);
    const dim = daysIn(month);
    const p = month === thisMonth ? Number(today.slice(8, 10)) / dim : month < thisMonth ? 1 : 0;
    const n = config.avgMonths;

    const pending = useMemo(() => pendingRecurring(txs, config.recurring, today), [txs, config.recurring, today]);
    const pendingSum = pending.filter((x) => monthKey(x.date) === month).reduce((s, x) => s + x.r.amount, 0);
    const restMed = useMemo(() => (p < 1 ? restOfMonth(txs, month, 6, p) : 0), [txs, month, p]);
    let forecast = p >= 1 ? cur.exp : cur.exp + restMed;
    if (p < 1) forecast = Math.max(forecast, cur.exp + pendingSum);
    const incomeLeft = Math.max(0, config.incomeExpected - cur.inc);
    const balanceEnd = balance - (forecast - cur.exp) + incomeLeft;
    const avgExp = trailingAvg(agg, month, n, (a) => a.exp);
    const [showAll, setShowAll] = useState(false);
    const [subOpen, setSubOpen] = useState<Set<string>>(new Set());
    const toggleSub = (k: string) =>
        setSubOpen((prev) => {
            const n = new Set(prev);
            if (n.has(k)) n.delete(k);
            else n.add(k);
            return n;
        });
    const inProgress = p > 0 && p < 1;
    const avgNow = useMemo(() => (inProgress ? avgToDate(txs, month, n, p) : avgExp), [inProgress, txs, month, n, p, avgExp]);
    const diffNow = cur.exp - avgNow;
    const hiddenCount = buckets.filter((b) => (cur.byBucket[b] ?? 0) < 1).length;

    const registerRec = (r: Recurring, date: string) => {
        if (r.variable) return onNew({ bucket: r.bucket, sub: r.sub, det: r.label, val: '', date });
        const tx = store.addTx({ date, bucket: r.bucket, sub: r.sub, det: r.label, val: r.amount, ...(anchor && date <= anchor.date ? { inSaldo: true } : {}) });
        setToast({ msg: `${r.label} registrato`, undo: () => store.deleteTx(tx.id) });
    };

    const saveVerify = () => {
        const v = Number((verify ?? '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
        if (!Number.isFinite(v)) return;
        const tx = store.addTx({ date: today, bucket: SALDO, sub: SALDO, det: 'Verifica ' + monthLabel(thisMonth).toLowerCase(), val: v });
        setVerify(null);
        setToast({ msg: 'Saldo aggiornato', undo: () => store.deleteTx(tx.id) });
    };
    const verifyNum = Number((verify ?? '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));

    const recentAll = txs.filter((t) => monthKey(t.date) === month && t.bucket !== SALDO).sort((a, b) => (b.date + String(b.id).padStart(6, '0')).localeCompare(a.date + String(a.id).padStart(6, '0')));
    const toVerify = recentAll.filter((t) => !t.ver).length;
    const recent = recentAll.slice(0, 6);

    return (
        <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '4px 0 14px' }}>
                <button aria-label="Mese precedente" onClick={() => setMonth(addMonths(month, -1))} style={navBtn}>
                    <Icon name="left" />
                </button>
                <h2 style={{ fontSize: 20, margin: 0, minWidth: 170, textAlign: 'center' }}>{monthLabel(month)}</h2>
                <button aria-label="Mese successivo" onClick={() => setMonth(addMonths(month, 1))} style={navBtn}>
                    <Icon name="right" />
                </button>
                {month !== thisMonth && (
                    <button onClick={() => setMonth(thisMonth)} style={{ ...btn('ghost'), padding: '6px 10px', fontSize: 13 }}>
                        Oggi
                    </button>
                )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, paddingBottom: 18 }}>
                <Kpi title="Saldo attuale" value={fmt(balance)} note={anchor ? `Dalla verifica del ${dayLabel(anchor.date)}` : 'Nessuna verifica registrata'}>
                    <button onClick={() => setVerify(verify === null ? '' : null)} style={linkBtn}>
                        Verifica saldo
                    </button>
                </Kpi>
                <Kpi
                    title={p >= 1 ? 'Spese del mese' : 'Previsione spese fine mese'}
                    value={fmt0(forecast)}
                    tone={forecast > budgetTot ? C.red : C.ink}
                    note={`${forecast > budgetTot ? fmt0(forecast - budgetTot) + ' sopra' : fmt0(budgetTot - forecast) + ' sotto'} il budget di ${fmt0(budgetTot)}`}
                />
                {month === thisMonth && <Kpi title="Saldo previsto fine mese" value={fmt0(balanceEnd)} note={incomeLeft > 0 ? `Include ${fmt0(incomeLeft)} di entrate attese` : 'Entrate del mese già registrate'} />}
            </div>

            {verify !== null && (
                <div style={{ ...section, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div style={{ flex: '1 1 200px' }}>
                        <label htmlFor="vs" style={{ fontSize: 13, color: C.muted, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                            Saldo reale del conto (€)
                        </label>
                        <input id="vs" autoFocus inputMode="decimal" value={verify} onChange={(e) => setVerify(e.target.value)} style={input} />
                    </div>
                    {verify !== '' && Number.isFinite(verifyNum) && (
                        <p style={{ margin: '0 0 10px', fontSize: 14, color: Math.abs(verifyNum - balance) < 1 ? C.green : C.amber }}>
                            {Math.abs(verifyNum - balance) < 1 ? 'Torna con i movimenti' : `Differenza ${fmt(verifyNum - balance)}`}
                        </p>
                    )}
                    <button style={btn('ghost')} onClick={() => setVerify(null)}>
                        Annulla
                    </button>
                    <button style={btn('primary')} onClick={saveVerify}>
                        Salva saldo
                    </button>
                    <p style={{ flexBasis: '100%', fontSize: 12, color: C.muted, margin: 0 }}>
                        Il saldo che salvi diventa il nuovo punto di partenza: da lì il saldo attuale si ricalcola con i movimenti successivi.
                    </p>
                </div>
            )}

            <div style={section}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                    <h3 style={sectionTitle}>Spese del mese</h3>
                    <span style={{ ...num, fontSize: 14 }}>
                        <b>{fmt(cur.exp)}</b> <span style={{ color: C.muted }}>/ {fmt0(budgetTot)}</span>
                    </span>
                </div>
                <Bar value={cur.exp} max={budgetTot} mark={inProgress ? avgNow : undefined} />
                {inProgress && (
                    <p style={{ fontSize: 14, margin: '8px 0 0' }}>
                        Ora sei a <b style={num}>{fmt0(cur.exp)}</b>: nello stesso giorno degli ultimi {n} mesi eri in media a <b style={num}>{fmt0(avgNow)}</b>, quindi sei{' '}
                        <b style={{ ...num, color: diffNow > 0 ? C.red : C.green }}>{diffNow > 0 ? `${fmt0(diffNow)} sopra` : `${fmt0(-diffNow)} sotto`}</b> la media.
                    </p>
                )}
                <p style={{ fontSize: 12, color: C.muted, margin: '6px 0 0' }}>
                    {inProgress ? 'La tacca sulla barra indica quella media. ' : ''}Media del mese intero, ultimi {n} mesi: {fmt0(avgExp)}
                </p>
            </div>

            {month === thisMonth && pending.length > 0 && (
                <div style={section}>
                    <h3 style={{ ...sectionTitle, marginBottom: 2 }}>Ricorrenti in attesa</h3>
                    <p style={{ fontSize: 12, color: C.muted, margin: '0 0 6px' }}>Non ancora registrate, anche dei 2 mesi precedenti</p>
                    {pending.map(({ r, date, future }) => (
                        <div key={r.id + date} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: `1px solid ${C.soft}` }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 15, fontWeight: 600 }}>{r.label}</div>
                                <div style={{ fontSize: 12, color: C.muted }}>
                                    {future ? 'Previsto il ' : ''}
                                    {dayLabel(date)} · {r.bucket} › {r.sub}
                                </div>
                            </div>
                            <span style={{ ...num, fontSize: 14, color: C.muted }}>{r.variable ? 'Variabile' : fmt(r.amount)}</span>
                            <button style={{ ...btn('ghost'), padding: '6px 12px', fontSize: 14 }} onClick={() => registerRec(r, date)}>
                                {r.variable ? 'Inserisci' : 'Registra'}
                            </button>
                        </div>
                    ))}
                </div>
            )}

            <div style={section}>
                <h3 style={sectionTitle}>Per bucket</h3>
                <div style={{ display: 'flex', fontSize: 12, color: C.muted, padding: '0 0 6px' }}>
                    <span style={{ flex: 1 }}>Bucket</span>
                    <span style={{ width: 86, textAlign: 'right' }}>Speso</span>
                    <span style={{ width: 76, textAlign: 'right' }}>Budget</span>
                    <span style={{ width: 76, textAlign: 'right' }}>Media</span>
                </div>
                {buckets
                    .map((b) => ({ b, spent: cur.byBucket[b] ?? 0, over: (cur.byBucket[b] ?? 0) - (config.budgets[b] ?? 0) }))
                    .filter((r) => showAll || r.spent >= 1)
                    .sort((a, c) => c.spent - a.spent)
                    .map(({ b }) => {
                    const spent = cur.byBucket[b] ?? 0;
                    const bud = config.budgets[b] ?? 0;
                    const avg = trailingAvg(agg, month, n, (a) => a.byBucket[b] ?? 0);
                    const isOpen = open === b;
                    return (
                        <div key={b} style={{ borderBottom: `1px solid ${C.soft}` }}>
                            <button onClick={() => setOpen(isOpen ? null : b)} style={rowBtn} aria-expanded={isOpen}>
                                <span style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 4, fontWeight: 600, minWidth: 0 }}>
                                    <Icon name={isOpen ? 'up' : 'down'} size={16} color={C.muted} />
                                    {b}
                                </span>
                                <span style={{ ...num, width: 86, textAlign: 'right', color: bud > 0 && spent > bud ? C.red : C.ink, fontWeight: 600 }}>{fmt0(spent)}</span>
                                <span style={{ ...num, width: 76, textAlign: 'right', color: C.muted }}>{bud ? fmt0(bud) : '—'}</span>
                                <span style={{ ...num, width: 76, textAlign: 'right', color: C.muted }}>{fmt0(avg)}</span>
                            </button>
                            <div style={{ padding: '0 0 10px 20px' }}>
                                <Bar value={spent} max={bud || avg} />
                            </div>
                            {isOpen && (
                                <div style={{ padding: '0 0 10px 20px' }}>
                                    {[...(config.cats[b] ?? [])].sort((x, y) => (cur.bySub[b + '|' + y] ?? 0) - (cur.bySub[b + '|' + x] ?? 0)).map((s) => {
                                        const v = cur.bySub[b + '|' + s] ?? 0;
                                        const a = trailingAvg(agg, month, n, (x) => x.bySub[b + '|' + s] ?? 0);
                                        if (!v && a < 0.5) return null;
                                        return (
                                            <div key={s}>
                                                {(() => {
                                                    const k = b + '|' + s;
                                                    const exp = subOpen.has(k);
                                                    const items = v
                                                        ? txs.filter((t) => t.bucket === b && t.sub === s && monthKey(t.date) === month).sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id)
                                                        : [];
                                                    return (
                                                        <>
                                                            <button
                                                                onClick={() => v && toggleSub(k)}
                                                                aria-expanded={v ? exp : undefined}
                                                                disabled={!v}
                                                                style={{ display: 'flex', alignItems: 'center', width: '100%', fontSize: 14, padding: '6px 0', border: 'none', background: 'none', cursor: v ? 'pointer' : 'default', color: C.ink, fontFamily: 'inherit', textAlign: 'left' }}
                                                            >
                                                                <span style={{ width: 18, display: 'inline-flex' }}>{v ? <Icon name={exp ? 'up' : 'down'} size={14} color={C.muted} /> : null}</span>
                                                                <span style={{ flex: 1, color: v ? C.ink : C.muted, fontWeight: exp ? 700 : 400 }}>
                                                                    {s}
                                                                    {v ? <span style={{ color: C.muted, fontSize: 12, fontWeight: 400 }}> · {items.length}</span> : null}
                                                                </span>
                                                                <span style={{ ...num, width: 86, textAlign: 'right', fontWeight: v ? 600 : 400, color: v ? C.ink : C.muted }}>{fmt0(v)}</span>
                                                                <span style={{ width: 76 }} />
                                                                <span style={{ ...num, width: 76, textAlign: 'right', color: C.muted }}>{fmt0(a)}</span>
                                                            </button>
                                                            {exp && (
                                                                <div style={{ padding: '0 0 6px 18px', borderLeft: `2px solid ${C.accentSoft}`, marginLeft: 6 }}>
                                                                    {items.map((t) => (
                                                                        <TxRow key={t.id} t={t} onEdit={onEdit} onToggle={store.toggleVerified} showDate />
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })}
                {hiddenCount > 0 && (
                    <button onClick={() => setShowAll(!showAll)} style={linkBtn}>
                        {showAll ? 'Nascondi i bucket a zero' : `Mostra ${hiddenCount} bucket a zero`}
                    </button>
                )}
                <div style={{ display: 'flex', padding: '12px 0 0', fontSize: 15 }}>
                    <span style={{ flex: 1, fontWeight: 600, paddingLeft: 20 }}>{INCOME}</span>
                    <span style={{ ...num, width: 86, textAlign: 'right', color: C.green, fontWeight: 600 }}>{fmt0(cur.inc)}</span>
                    <span style={{ ...num, width: 76, textAlign: 'right', color: C.muted }}>{fmt0(config.incomeExpected)}</span>
                    <span style={{ ...num, width: 76, textAlign: 'right', color: C.muted }}>{fmt0(trailingAvg(agg, month, n, (a) => a.inc))}</span>
                </div>
            </div>

            <div style={section}>
                <h3 style={{ ...sectionTitle, marginBottom: 6 }}>Ultimi movimenti</h3>
                {month === thisMonth && <VerBookmark txs={txs} onReconcile={onReconcile} />}
                {recentAll.length > 0 && (
                    <p style={{ fontSize: 12, color: toVerify ? C.amber : C.green, margin: '0 0 6px' }}>
                        {toVerify ? `${toVerify} movimenti del mese da verificare con la banca` : 'Tutti i movimenti del mese sono verificati'}
                    </p>
                )}
                {recent.length === 0 && <p style={{ color: C.muted, fontSize: 14, margin: 0 }}>Nessun movimento in questo mese.</p>}
                {recent.map((t) => (
                    <TxRow key={t.id} t={t} onEdit={onEdit} onToggle={store.toggleVerified} showDate />
                ))}
            </div>
        </div>
    );
}

function Kpi({ title, value, note, tone = C.ink, children }: { title: string; value: string; note: string; tone?: string; children?: React.ReactNode }) {
    return (
        <div>
            <div style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>{title}</div>
            <div style={{ ...num, fontSize: 28, fontWeight: 700, color: tone, margin: '2px 0' }}>{value}</div>
            <div style={{ fontSize: 12, color: C.muted }}>{note}</div>
            {children}
        </div>
    );
}

const navBtn: React.CSSProperties = { border: `1px solid ${C.rule}`, background: C.surface, borderRadius: 10, width: 36, height: 36, display: 'grid', placeItems: 'center', cursor: 'pointer' };
const linkBtn: React.CSSProperties = { border: 'none', background: 'none', color: C.accent, fontWeight: 600, fontSize: 14, padding: '6px 0', cursor: 'pointer' };
const rowBtn: React.CSSProperties = { display: 'flex', alignItems: 'center', width: '100%', gap: 0, padding: '10px 0 6px', border: 'none', background: 'none', cursor: 'pointer', fontSize: 15, color: C.ink, fontFamily: 'inherit' };
