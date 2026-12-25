import { useMemo, useState } from 'react';
import { Store } from '../store';
import { buildDetailIndex, currentBalance, dayLabel, SALDO, Tx } from '../model';
import { btn, C, Chip, input, label, Sheet } from './ui';

export type TxDraft = { id?: number; date: string; bucket: string; sub: string; det: string; val: string; inSaldo?: boolean };

export function TxSheet({
    draft,
    store,
    onClose,
    onSave,
    onDelete,
}: {
    draft: TxDraft;
    store: Store;
    onClose: () => void;
    onSave: (t: Omit<Tx, 'id'> & { id?: number }) => void;
    onDelete: (id: number) => void;
}) {
    const [d, setD] = useState<TxDraft>(draft);
    const [err, setErr] = useState('');
    const { config, txs } = store;
    const isSaldo = d.bucket === SALDO;
    const buckets = config.order.filter((b) => b !== SALDO || isSaldo);
    const subs = config.cats[d.bucket] ?? [];
    const index = useMemo(() => buildDetailIndex(txs), [txs]);
    const [showSug, setShowSug] = useState(false);
    const anchor = useMemo(() => currentBalance(txs).anchor, [txs]);
    const askSaldo = !isSaldo && !!anchor && (d.id === undefined || d.id > anchor.id) && !!d.date && d.date <= anchor.date;
    const [inSaldo, setInSaldo] = useState<boolean | null>(draft.inSaldo === undefined ? (draft.id !== undefined ? false : null) : draft.inSaldo);

    const sugg = useMemo(() => {
        const q = d.det.trim().toLowerCase();
        if (q.length < 2) return [];
        return index
            .filter((e) => e.det.toLowerCase().includes(q) && e.det.toLowerCase() !== q)
            .sort((a, b) => (a.det.toLowerCase().startsWith(q) ? -1 : 0) - (b.det.toLowerCase().startsWith(q) ? -1 : 0) || b.n - a.n)
            .slice(0, 6);
    }, [d.det, index]);

    const save = () => {
        const v = Number(d.val.replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
        if (!Number.isFinite(v) || v <= 0) return setErr("Inserisci un importo maggiore di zero.");
        if (!d.bucket) return setErr('Scegli un bucket.');
        if (!d.sub) return setErr('Scegli un sub bucket.');
        if (!d.date) return setErr('Inserisci la data.');
        if (askSaldo && inSaldo === null) return setErr('Indica se il movimento è già compreso nel saldo verificato.');
        onSave({ id: d.id, date: d.date, bucket: d.bucket, sub: d.sub, det: d.det.trim(), val: Math.round(v * 100) / 100, ...(askSaldo && inSaldo ? { inSaldo: true } : {}) });
    };

    return (
        <Sheet title={d.id !== undefined ? 'Modifica movimento' : 'Nuovo movimento'} onClose={onClose}>
            <label style={label} htmlFor="amt">
                Importo (€)
            </label>
            <input
                id="amt"
                autoFocus={d.id === undefined}
                inputMode="decimal"
                placeholder="0,00"
                value={d.val}
                onChange={(e) => setD({ ...d, val: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && save()}
                style={{ ...input, fontSize: 28, height: 56, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}
            />

            <div style={{ marginTop: 14, position: 'relative' }}>
                <label style={label} htmlFor="det">
                    Dettaglio
                </label>
                <input
                    id="det"
                    value={d.det}
                    placeholder="Es. Esselunga, pieno, pranzo…"
                    onFocus={() => setShowSug(true)}
                    onBlur={() => setTimeout(() => setShowSug(false), 150)}
                    onChange={(e) => setD({ ...d, det: e.target.value })}
                    style={input}
                />
                {showSug && sugg.length > 0 && (
                    <div style={{ position: 'absolute', left: 0, right: 0, top: '100%', background: C.surface, border: `1px solid ${C.rule}`, borderRadius: 10, marginTop: 4, zIndex: 5, overflow: 'hidden' }}>
                        {sugg.map((s) => (
                            <button
                                key={s.det}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                    setD({ ...d, det: s.det, bucket: d.bucket && d.id !== undefined ? d.bucket : s.bucket, sub: d.sub && d.id !== undefined ? d.sub : s.sub });
                                    setShowSug(false);
                                }}
                                style={{ display: 'flex', justifyContent: 'space-between', width: '100%', padding: '10px 12px', border: 'none', borderBottom: `1px solid ${C.soft}`, background: 'none', cursor: 'pointer', fontSize: 14, textAlign: 'left', color: C.ink }}
                            >
                                <span>{s.det}</span>
                                <span style={{ color: C.muted, fontSize: 12 }}>
                                    {s.bucket} › {s.sub}
                                </span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div style={{ marginTop: 14 }}>
                <span style={label}>Bucket</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {buckets.map((b) => (
                        <Chip key={b} on={d.bucket === b} onClick={() => setD({ ...d, bucket: b, sub: (config.cats[b] ?? []).length === 1 ? config.cats[b][0] : (config.cats[b] ?? []).includes(d.sub) ? d.sub : '' })}>
                            {b}
                        </Chip>
                    ))}
                </div>
            </div>

            {d.bucket && (
                <div style={{ marginTop: 14 }}>
                    <span style={label}>Sub bucket</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {subs.map((s) => (
                            <Chip key={s} on={d.sub === s} onClick={() => setD({ ...d, sub: s })}>
                                {s}
                            </Chip>
                        ))}
                    </div>
                </div>
            )}

            <div style={{ marginTop: 14, maxWidth: 220 }}>
                <label style={label} htmlFor="dt">
                    Data
                </label>
                <input id="dt" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} style={input} />
            </div>

            {askSaldo && anchor && (
                <div style={{ marginTop: 14, borderTop: `1px solid ${C.rule}`, paddingTop: 12 }}>
                    <span style={label}>È già compreso nel saldo verificato del {dayLabel(anchor.date)}?</span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <Chip on={inSaldo === true} onClick={() => setInSaldo(true)}>
                            Sì, non cambiare il saldo
                        </Chip>
                        <Chip on={inSaldo === false} onClick={() => setInSaldo(false)}>
                            No, aggiornalo
                        </Chip>
                    </div>
                </div>
            )}

            {err && <p style={{ color: C.red, fontSize: 14, margin: '12px 0 0' }}>{err}</p>}

            <div style={{ display: 'flex', gap: 10, marginTop: 18, justifyContent: 'space-between' }}>
                {d.id !== undefined ? (
                    <button style={{ ...btn('ghost'), color: C.red }} onClick={() => onDelete(d.id as number)}>
                        Elimina
                    </button>
                ) : (
                    <span />
                )}
                <button style={{ ...btn('primary'), minWidth: 140 }} onClick={save}>
                    Salva
                </button>
            </div>
        </Sheet>
    );
}
