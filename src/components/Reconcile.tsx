import { useMemo, useState } from 'react';
import { Store } from '../store';
import { appOnly, BankRow, days, matchBank, parseBank, suggestFor, yearTypo } from '../bank';
import { currentBalance, dayLabel, fmt, INCOME, SALDO, Tx } from '../model';
import { btn, C, Icon, input, label, num, section, Sheet, ToastT } from './ui';

type Add = { on: boolean; bucket: string; sub: string; det: string };

export function Reconcile({ store, onClose, setToast }: { store: Store; onClose: () => void; setToast: (t: ToastT) => void }) {
    const { txs, config } = store;
    const [text, setText] = useState('');
    const [rows, setRows] = useState<BankRow[] | null>(null);
    const [adds, setAdds] = useState<Record<number, Add>>({});
    const [links, setLinks] = useState<Record<number, number | null>>({});
    const [err, setErr] = useState('');
    const [showExtra, setShowExtra] = useState(false);
    const [showFound, setShowFound] = useState(true);
    const [sel, setSel] = useState<Record<string, boolean>>({});
    const isOn = (k: string) => sel[k] !== false;
    const tog = (k: string) => setSel({ ...sel, [k]: !isOn(k) });

    const matches = useMemo(() => (rows ? matchBank(rows, txs) : []), [rows, txs]);
    const toVerify = matches.filter((m) => m.tx && !m.tx.ver);
    const already = matches.filter((m) => m.tx && m.tx.ver);
    const missing = matches.filter((m) => !m.tx).map((m) => m.row);
    const linkedIds = new Set(Object.values(links).filter((v): v is number => v != null));
    const extra = useMemo(() => appOnly(matches, txs), [matches, txs]).filter((t) => !linkedIds.has(t.id));
    const matchedIds = useMemo(() => new Set(matches.filter((m) => m.tx).map((m) => (m.tx as Tx).id)), [matches]);
    /** App entries with the same amount and type, not matched, within ~2 months: probably the same movement with a wrong date. */
    const candFor = (row: BankRow, cur: Record<number, number | null>) =>
        txs
            .filter(
                (t) =>
                    t.bucket !== SALDO &&
                    !matchedIds.has(t.id) &&
                    (t.bucket === INCOME) === row.income &&
                    Math.abs(t.val - row.val) < 0.005 &&
                    (Math.abs(days(t.date, row.date)) <= 62 || yearTypo(t.date, row.date)) &&
                    !Object.entries(cur).some(([k, v]) => v === t.id && Number(k) !== row.key),
            )
            .sort((a, b) => Math.abs(days(a.date, row.date)) - Math.abs(days(b.date, row.date)));
    const linkedCount = missing.filter((r) => links[r.key] != null).length;
    const verSel = toVerify.filter((m) => isOn('v' + (m.tx as Tx).id));
    const linkSel = missing.filter((r) => links[r.key] != null && isOn('l' + r.key));
    const toAdd = missing.filter((r) => links[r.key] == null && adds[r.key]?.on);
    const anchor = useMemo(() => currentBalance(txs).anchor, [txs]);
    const buckets = config.order.filter((b) => b !== SALDO);

    const analyze = () => {
        const r = parseBank(text);
        if (!r.length) return setErr('Non ho trovato movimenti nel testo incollato. Copia la lista con date e importi.');
        const a: Record<number, Add> = {};
        const l: Record<number, number | null> = {};
        const ms = matchBank(r, txs);
        const used = new Set(ms.filter((m) => m.tx).map((m) => (m.tx as Tx).id));
        for (const m of ms) {
            if (m.tx) continue;
            const s = suggestFor(m.row, config);
            a[m.row.key] = { on: true, ...s };
            const c = txs
                .filter((t) => t.bucket !== SALDO && !used.has(t.id) && (t.bucket === INCOME) === m.row.income && Math.abs(t.val - m.row.val) < 0.005 && (Math.abs(days(t.date, m.row.date)) <= 62 || yearTypo(t.date, m.row.date)))
                .sort((x, y) => Math.abs(days(x.date, m.row.date)) - Math.abs(days(y.date, m.row.date)))[0];
            if (c) used.add(c.id);
            l[m.row.key] = c ? c.id : null;
        }
        setErr('');
        setAdds(a);
        setLinks(l);
        setRows(r);
    };

    const apply = () => {
        const chosen = toAdd;
        const noCat = chosen.filter((r) => !adds[r.key].bucket || !adds[r.key].sub).length;
        if (noCat) return setErr(`${noCat} movimenti della banca senza categoria: sceglila oppure togli la spunta.`);
        const newTx: Omit<Tx, 'id'>[] = chosen.map((r) => {
            const a = adds[r.key];
            return { date: r.date, bucket: a.bucket, sub: a.sub, det: a.det.trim() || r.desc, val: r.val, ver: true, ...(anchor && r.date <= anchor.date ? { inSaldo: true } : {}) };
        });
        const updates: Tx[] = [];
        for (const r of linkSel) {
            const id = links[r.key];
            const t = id != null ? txs.find((x) => x.id === id) : undefined;
            if (t) updates.push({ ...t, ver: true, date: r.date });
        }
        const res = store.reconcileApply(
            verSel.map((m) => (m.tx as Tx).id),
            newTx,
            updates,
        );
        onClose();
        setToast({
            msg: `${res.verified.length} spuntati${res.prev.length ? `, ${res.prev.length} collegati` : ''}, ${res.added.length} aggiunti`,
            undo: () => store.undoReconcile(res.verified, res.added, res.prev),
        });
    };

    const upd = (k: number, p: Partial<Add>) => setAdds({ ...adds, [k]: { ...adds[k], ...p } });

    return (
        <Sheet title="Verifica con la banca" onClose={onClose}>
            {!rows && (
                <>
                    <label style={label} htmlFor="bank">
                        Testo copiato dalla lista movimenti della banca
                    </label>
                    <textarea id="bank" value={text} onChange={(e) => setText(e.target.value)} style={{ ...input, height: 180, fontSize: 13, resize: 'vertical' }} />
                    {err && <p style={{ color: C.red, fontSize: 14, margin: '10px 0 0' }}>{err}</p>}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
                        <button style={btn('primary')} onClick={analyze} disabled={!text.trim()}>
                            Analizza
                        </button>
                    </div>
                </>
            )}

            {rows && (
                <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 6 }}>
                        <Stat n={toVerify.length} t="trovati, da spuntare" c={C.green} />
                        <Stat n={already.length} t="già verificati" c={C.muted} />
                        <Stat n={missing.length - linkedCount} t="in banca, mancano nella app" c={missing.length - linkedCount ? C.red : C.muted} />
                    </div>
                    <p style={{ fontSize: 12, color: C.muted, margin: '0 0 4px' }}>
                        {rows.length} movimenti letti dal {dayLabel(rows.reduce((a, r) => (r.date < a ? r.date : a), rows[0].date))}.
                    </p>

                    {missing.length > 0 && (
                        <div style={section}>
                            <h3 style={{ fontSize: 15, margin: '0 0 4px', color: C.red }}>In banca ma non nella app ({missing.length})</h3>
                            <p style={{ fontSize: 12, color: C.muted, margin: '0 0 8px' }}>
                                Movimenti che hai in banca e non hai ancora inserito. Quelli spuntati verranno aggiunti, già verificati. Togli la spunta a quelli da non inserire.
                            </p>
                            {missing.map((r) => {
                                const a = adds[r.key];
                                if (!a) return null;
                                const needCat = a.on && (!a.bucket || !a.sub);
                                const lk = links[r.key] != null ? txs.find((t) => t.id === links[r.key]) : undefined;
                                if (lk)
                                    return (
                                        <div key={r.key} style={{ padding: '10px 0', borderBottom: `1px solid ${C.soft}` }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                <Tick on={isOn('l' + r.key)} onClick={() => tog('l' + r.key)} label="Collega" />
                                                <span style={{ flex: 1, minWidth: 0, ...(isOn('l' + r.key) ? {} : { color: C.muted }) }}>
                                                    <span style={{ display: 'block', fontSize: 15 }}>
                                                        {r.desc} <span style={{ color: C.muted, fontSize: 12 }}>· {dayLabel(r.date)}</span>
                                                    </span>
                                                    <span style={{ fontSize: 13, color: C.green, fontWeight: 600 }}>
                                                        Collegato a «{lk.det || lk.sub}» della app ({lk.bucket} › {lk.sub}, {dayLabel(lk.date)})
                                                    </span>
                                                    {lk.date !== r.date && <span style={{ display: 'block', fontSize: 12, color: C.muted }}>La data nella app verrà corretta al {dayLabel(r.date)}</span>}
                                                </span>
                                                <span style={{ ...num, fontWeight: 600 }}>
                                                    {r.income ? '+' : '−'}
                                                    {fmt(r.val)}
                                                </span>
                                                <button onClick={() => setLinks({ ...links, [r.key]: null })} style={{ ...btn('ghost'), padding: '6px 10px', fontSize: 13 }}>
                                                    Non è questo
                                                </button>
                                            </div>
                                        </div>
                                    );
                                const cands = candFor(r, links);
                                return (
                                    <div key={r.key} style={{ padding: '10px 0', borderBottom: `1px solid ${C.soft}` }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <Tick on={a.on} onClick={() => upd(r.key, { on: !a.on })} label="Aggiungi" />
                                            <span style={{ flex: 1, minWidth: 0, ...(a.on ? {} : { textDecoration: 'line-through', color: C.muted }) }}>
                                                <span style={{ display: 'block', fontSize: 15 }}>{r.desc}</span>
                                                <span style={{ fontSize: 12, color: C.muted }}>
                                                    {dayLabel(r.date)}
                                                    {needCat ? ' · ' : ''}
                                                    {needCat && <b style={{ color: C.red }}>scegli la categoria</b>}
                                                    {!a.on ? ' · ignorato' : ''}
                                                </span>
                                            </span>
                                            <span style={{ ...num, fontWeight: 600, color: !a.on ? C.muted : r.income ? C.green : C.ink }}>
                                                {r.income ? '+' : '−'}
                                                {fmt(r.val)}
                                            </span>
                                        </div>
                                        {cands.length > 0 && (
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginTop: 6, fontSize: 13 }}>
                                                <span style={{ color: C.muted }}>Forse è già nella app:</span>
                                                {cands.slice(0, 3).map((t) => (
                                                    <button key={t.id} onClick={() => setLinks({ ...links, [r.key]: t.id })} style={{ ...btn('ghost'), padding: '5px 10px', fontSize: 13 }}>
                                                        Collega a «{t.det || t.sub}» del {dayLabel(t.date)}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                        {a.on && (
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, marginTop: 8, paddingLeft: 34 }}>
                                                <select aria-label="Bucket" value={a.bucket} onChange={(e) => upd(r.key, { bucket: e.target.value, sub: (config.cats[e.target.value] ?? []).length === 1 ? config.cats[e.target.value][0] : '' })} style={{ ...input, borderColor: !a.bucket ? C.red : C.rule }}>
                                                    <option value="" disabled hidden>
                                                        Scegli…
                                                    </option>
                                                    {buckets.filter((b) => (b === INCOME) === r.income).map((b) => (
                                                        <option key={b}>{b}</option>
                                                    ))}
                                                </select>
                                                <select aria-label="Sub bucket" value={a.sub} onChange={(e) => upd(r.key, { sub: e.target.value })} style={{ ...input, borderColor: a.bucket && !a.sub ? C.red : C.rule }} disabled={!a.bucket}>
                                                    <option value="" disabled hidden>
                                                        Scegli…
                                                    </option>
                                                    {(config.cats[a.bucket] ?? []).map((s) => (
                                                        <option key={s}>{s}</option>
                                                    ))}
                                                </select>
                                                <input aria-label="Dettaglio" placeholder="Dettaglio" value={a.det} onChange={(e) => upd(r.key, { det: e.target.value })} style={input} />
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {toVerify.length > 0 && (
                        <div style={section}>
                            <button onClick={() => setShowFound(!showFound)} style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', color: C.green, fontWeight: 700, fontSize: 15, fontFamily: 'inherit' }}>
                                Trovati nella app ({toVerify.length}) {showFound ? '▲' : '▼'}
                            </button>
                            <p style={{ fontSize: 12, color: C.muted, margin: '2px 0 6px' }}>Quelli spuntati verranno segnati come verificati.</p>
                            {showFound &&
                                toVerify.map((m) => {
                                    const t = m.tx as Tx;
                                    const k = 'v' + t.id;
                                    const on = isOn(k);
                                    return (
                                        <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderBottom: `1px solid ${C.soft}` }}>
                                            <Tick on={on} onClick={() => tog(k)} label="Verifica" />
                                            <span style={{ flex: 1, minWidth: 0, color: on ? C.ink : C.muted }}>
                                                <span style={{ display: 'block', fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.det || t.sub}</span>
                                                <span style={{ fontSize: 12, color: C.muted }}>
                                                    {dayLabel(t.date)} · {t.bucket} › {t.sub} · in banca «{m.row.desc}»
                                                </span>
                                            </span>
                                            <span style={{ ...num, fontWeight: 600, color: on ? C.ink : C.muted }}>
                                                {m.row.income ? '+' : '−'}
                                                {fmt(m.row.val)}
                                            </span>
                                        </div>
                                    );
                                })}
                        </div>
                    )}

                    {extra.length > 0 && (
                        <div style={section}>
                            <button onClick={() => setShowExtra(!showExtra)} style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', color: C.amber, fontWeight: 700, fontSize: 14, fontFamily: 'inherit' }}>
                                {extra.length} movimenti nella app non trovati in banca {showExtra ? '▲' : '▼'}
                            </button>
                            {showExtra && (
                                <div style={{ marginTop: 6 }}>
                                    <p style={{ fontSize: 12, color: C.muted, margin: '0 0 4px' }}>Controlla importo o data: potrebbero essere sbagliati, oppure non ancora contabilizzati.</p>
                                    {extra.map((t) => (
                                        <div key={t.id} style={{ display: 'flex', fontSize: 14, padding: '5px 0', borderBottom: `1px solid ${C.soft}` }}>
                                            <span style={{ flex: 1 }}>
                                                {t.det || t.sub} <span style={{ color: C.muted, fontSize: 12 }}>· {dayLabel(t.date)}</span>
                                            </span>
                                            <span style={num}>{fmt(t.val)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {err && <p style={{ color: C.red, fontSize: 14, margin: '10px 0 0' }}>{err}</p>}
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 16 }}>
                        <button style={btn('ghost')} onClick={() => setRows(null)}>
                            Indietro
                        </button>
                        <button style={btn('primary')} onClick={apply} disabled={!verSel.length && !linkSel.length && !toAdd.length}>
                            Applica le spunte ({verSel.length + linkSel.length + toAdd.length})
                        </button>
                    </div>
                </>
            )}
        </Sheet>
    );
}

function Tick({ on, onClick, label: l }: { on: boolean; onClick: () => void; label: string }) {
    return (
        <button
            onClick={onClick}
            aria-pressed={on}
            aria-label={l}
            style={{ width: 24, height: 24, flexShrink: 0, borderRadius: 6, border: `1.5px solid ${on ? C.green : '#8A9099'}`, background: on ? C.green : C.surface, display: 'grid', placeItems: 'center', cursor: 'pointer', padding: 0 }}
        >
            {on && <Icon name="check" size={16} color="#fff" />}
        </button>
    );
}

function Stat({ n, t, c }: { n: number; t: string; c: string }) {
    return (
        <div>
            <div style={{ ...num, fontSize: 24, fontWeight: 700, color: c }}>{n}</div>
            <div style={{ fontSize: 12, color: C.muted }}>{t}</div>
        </div>
    );
}
