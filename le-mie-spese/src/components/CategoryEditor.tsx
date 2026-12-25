import { useMemo, useState } from 'react';
import { Store } from '../store';
import { fmt, matchesName, SALDO } from '../model';
import { btn, C, Icon, input, label, num, section, sectionTitle, Sheet, ToastT } from './ui';

type Pending = { bucket: string; name: string };

export function CategoryEditor({ store, setToast }: { store: Store; setToast: (t: ToastT) => void }) {
    const { config, saveConfig, bulkUpdate } = store;
    const [open, setOpen] = useState<string | null>(null);
    const [newName, setNewName] = useState('');
    const [editing, setEditing] = useState<{ sub: string; value: string; mode: 'rename' | 'delete' } | null>(null);
    const [pending, setPending] = useState<Pending | null>(null);
    const buckets = config.order.filter((b) => b !== SALDO);

    const counts = useMemo(() => {
        const c: Record<string, number> = {};
        for (const t of store.txs) c[t.bucket + '|' + t.sub] = (c[t.bucket + '|' + t.sub] ?? 0) + 1;
        return c;
    }, [store.txs]);

    const addSub = (bucket: string) => {
        const name = newName.trim();
        if (!name || (config.cats[bucket] ?? []).some((s) => s.toLowerCase() === name.toLowerCase())) return;
        const list = [...(config.cats[bucket] ?? [])];
        const ai = list.indexOf('Altro');
        if (ai >= 0) list.splice(ai, 0, name);
        else list.push(name);
        void saveConfig({ ...config, cats: { ...config.cats, [bucket]: list } });
        setNewName('');
        if ((counts[bucket + '|Altro'] ?? 0) > 0) setPending({ bucket, name });
        else setToast({ msg: `${name} aggiunto a ${bucket}` });
    };

    const rename = (bucket: string, from: string, to: string) => {
        to = to.trim();
        if (!to || to === from || (config.cats[bucket] ?? []).includes(to)) return setEditing(null);
        const cats = { ...config.cats, [bucket]: config.cats[bucket].map((s) => (s === from ? to : s)) };
        const recurring = config.recurring.map((r) => (r.bucket === bucket && r.sub === from ? { ...r, sub: to } : r));
        void saveConfig({ ...config, cats, recurring });
        bulkUpdate((t) => (t.bucket === bucket && t.sub === from ? { ...t, sub: to } : null));
        setEditing(null);
        setToast({ msg: `Rinominato in ${to}`, undo: () => rename2(bucket, to, from) });
    };
    const rename2 = (bucket: string, from: string, to: string) => {
        const c = store.config;
        void saveConfig({ ...c, cats: { ...c.cats, [bucket]: c.cats[bucket].map((s) => (s === from ? to : s)) }, recurring: c.recurring.map((r) => (r.bucket === bucket && r.sub === from ? { ...r, sub: to } : r)) });
        bulkUpdate((t) => (t.bucket === bucket && t.sub === from ? { ...t, sub: to } : null));
    };

    const remove = (bucket: string, sub: string, dest: string) => {
        const cats = { ...config.cats, [bucket]: config.cats[bucket].filter((s) => s !== sub) };
        const recurring = config.recurring.map((r) => (r.bucket === bucket && r.sub === sub ? { ...r, sub: dest } : r));
        void saveConfig({ ...config, cats, recurring });
        const n = bulkUpdate((t) => (t.bucket === bucket && t.sub === sub ? { ...t, sub: dest } : null));
        setEditing(null);
        setToast({ msg: `${sub} eliminato${n ? `, ${n} voci spostate in ${dest}` : ''}` });
    };

    return (
        <div style={section}>
            <h3 style={sectionTitle}>Categorie</h3>
            {buckets.map((b) => {
                const subs = config.cats[b] ?? [];
                const isOpen = open === b;
                return (
                    <div key={b} style={{ borderBottom: `1px solid ${C.soft}` }}>
                        <button
                            onClick={() => { setOpen(isOpen ? null : b); setEditing(null); setNewName(''); }}
                            aria-expanded={isOpen}
                            style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%', padding: '11px 0', border: 'none', background: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 600, color: C.ink, fontFamily: 'inherit' }}
                        >
                            <Icon name={isOpen ? 'up' : 'down'} size={16} color={C.muted} />
                            <span style={{ flex: 1, textAlign: 'left' }}>{b}</span>
                            <span style={{ fontSize: 12, color: C.muted, fontWeight: 500 }}>{subs.length} sub bucket</span>
                        </button>
                        {isOpen && (
                            <div style={{ padding: '0 0 14px 22px' }}>
                                {subs.map((s) => {
                                    const ed = editing && editing.sub === s ? editing : null;
                                    return (
                                        <div key={s} style={{ padding: '6px 0', borderBottom: `1px solid ${C.soft}` }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <span style={{ flex: 1, fontSize: 15 }}>{s}</span>
                                                <span style={{ ...num, fontSize: 12, color: C.muted }}>{counts[b + '|' + s] ?? 0} voci</span>
                                                <button aria-label={`Rinomina ${s}`} onClick={() => setEditing({ sub: s, value: s, mode: 'rename' })} style={iconBtn}>
                                                    <Icon name="edit" size={16} color={C.muted} />
                                                </button>
                                                {subs.length > 1 && (
                                                    <button aria-label={`Elimina ${s}`} onClick={() => setEditing({ sub: s, value: subs.find((x) => x !== s) ?? '', mode: 'delete' })} style={iconBtn}>
                                                        <Icon name="trash" size={16} color={C.muted} />
                                                    </button>
                                                )}
                                            </div>
                                            {ed && ed.mode === 'rename' && (
                                                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                                                    <label htmlFor="ren" style={{ position: 'absolute', left: -9999 }}>Nuovo nome</label>
                                                    <input id="ren" autoFocus value={ed.value} onChange={(e) => setEditing({ ...ed, value: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && rename(b, s, ed.value)} style={input} />
                                                    <button style={btn('primary')} onClick={() => rename(b, s, ed.value)}>Rinomina</button>
                                                </div>
                                            )}
                                            {ed && ed.mode === 'delete' && (
                                                <div style={{ marginTop: 6 }}>
                                                    <label style={label} htmlFor="dst">Sposta le sue {counts[b + '|' + s] ?? 0} voci in</label>
                                                    <div style={{ display: 'flex', gap: 8 }}>
                                                        <select id="dst" value={ed.value} onChange={(e) => setEditing({ ...ed, value: e.target.value })} style={input}>
                                                            {subs.filter((x) => x !== s).map((x) => <option key={x}>{x}</option>)}
                                                        </select>
                                                        <button style={btn('danger')} onClick={() => remove(b, s, ed.value)}>Elimina</button>
                                                        <button style={btn('ghost')} onClick={() => setEditing(null)}>Annulla</button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                                    <label htmlFor={'new-' + b} style={{ position: 'absolute', left: -9999 }}>Nuovo sub bucket</label>
                                    <input id={'new-' + b} placeholder="Nuovo sub bucket" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addSub(b)} style={input} />
                                    <button style={btn('primary')} onClick={() => addSub(b)}>Aggiungi</button>
                                </div>
                            </div>
                        )}
                    </div>
                );
            })}
            {pending && <Recategorize store={store} pending={pending} onClose={() => setPending(null)} setToast={setToast} />}
        </div>
    );
}

function Recategorize({ store, pending, onClose, setToast }: { store: Store; pending: Pending; onClose: () => void; setToast: (t: ToastT) => void }) {
    const { bucket, name } = pending;
    const groups = useMemo(() => {
        const m = new Map<string, { det: string; n: number; tot: number; ids: number[] }>();
        for (const t of store.txs) {
            if (t.bucket !== bucket || t.sub !== 'Altro') continue;
            const k = (t.det || '(senza dettaglio)').trim().toLowerCase();
            const g = m.get(k) ?? { det: t.det || '(senza dettaglio)', n: 0, tot: 0, ids: [] };
            g.n++;
            g.tot += t.val;
            g.ids.push(t.id);
            m.set(k, g);
        }
        return [...m.values()].map((g) => ({ ...g, sug: matchesName(g.det, name) })).sort((a, b) => Number(b.sug) - Number(a.sug) || b.tot - a.tot);
    }, [store.txs, bucket, name]);
    const [sel, setSel] = useState<Set<string>>(() => new Set(groups.filter((g) => g.sug).map((g) => g.det.toLowerCase())));
    const [q, setQ] = useState('');
    const shown = groups.filter((g) => !q.trim() || g.det.toLowerCase().includes(q.trim().toLowerCase()));
    const ids = new Set(groups.filter((g) => sel.has(g.det.toLowerCase())).flatMap((g) => g.ids));

    const apply = () => {
        const moved = store.bulkUpdate((t) => (ids.has(t.id) ? { ...t, sub: name } : null));
        onClose();
        setToast({ msg: `${moved} voci spostate in ${name}`, undo: () => store.bulkUpdate((t) => (ids.has(t.id) && t.sub === name ? { ...t, sub: 'Altro' } : null)) });
    };
    const toggle = (k: string) => {
        const n = new Set(sel);
        if (n.has(k)) n.delete(k);
        else n.add(k);
        setSel(n);
    };

    return (
        <Sheet title={`Sposta voci in ${name}`} onClose={onClose}>
            <p style={{ fontSize: 14, color: C.muted, margin: '0 0 10px' }}>
                Scegli quali voci di {bucket} › Altro appartengono a {name}. Quelle suggerite sono già selezionate.
            </p>
            <label htmlFor="rq" style={{ position: 'absolute', left: -9999 }}>Cerca</label>
            <input id="rq" placeholder="Cerca tra le voci" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...input, marginBottom: 8 }} />
            <div style={{ maxHeight: '48vh', overflowY: 'auto', borderTop: `1px solid ${C.rule}` }}>
                {shown.length === 0 && <p style={{ color: C.muted, fontSize: 14 }}>Nessuna voce trovata.</p>}
                {shown.map((g) => {
                    const k = g.det.toLowerCase();
                    return (
                        <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: `1px solid ${C.soft}`, cursor: 'pointer' }}>
                            <input type="checkbox" checked={sel.has(k)} onChange={() => toggle(k)} />
                            <span style={{ flex: 1, minWidth: 0, fontSize: 15 }}>
                                {g.det}
                                {g.sug && <span style={{ marginLeft: 8, fontSize: 11, color: C.accent, fontWeight: 700 }}>Suggerita</span>}
                            </span>
                            <span style={{ ...num, fontSize: 12, color: C.muted }}>{g.n} · {fmt(g.tot)}</span>
                        </label>
                    );
                })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 14 }}>
                <button style={btn('ghost')} onClick={onClose}>Lascia in Altro</button>
                <button style={btn('primary')} disabled={ids.size === 0} onClick={apply}>
                    Sposta {ids.size} voci
                </button>
            </div>
        </Sheet>
    );
}

const iconBtn: React.CSSProperties = { border: 'none', background: 'none', cursor: 'pointer', padding: 6, display: 'grid', placeItems: 'center' };
