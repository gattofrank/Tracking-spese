import { useMemo, useState } from 'react';
import { Store } from '../store';
import { dayLabel, fmt, INCOME, monthKey, monthLabel, SALDO, Tx } from '../model';
import { btn, C, Icon, input, num } from './ui';
import { TxRow } from './TxRow';
import { VerBookmark } from './VerBookmark';

export function TxList({ store, onEdit, onReconcile }: { store: Store; onEdit: (t: Tx) => void; onReconcile: () => void }) {
    const { txs, config } = store;
    const [q, setQ] = useState('');
    const [bucket, setBucket] = useState('');
    const [month, setMonth] = useState('');
    const [limit, setLimit] = useState(80);
    const [vf, setVf] = useState<'' | 'todo' | 'done'>('');

    const months = useMemo(() => [...new Set(txs.map((t) => monthKey(t.date)))].sort().reverse(), [txs]);
    const rows = useMemo(() => {
        const s = q.trim().toLowerCase();
        return txs
            .filter((t) => (!vf || (vf === 'todo' ? !t.ver : !!t.ver)) && (!bucket || t.bucket === bucket) && (!month || monthKey(t.date) === month) && (!s || `${t.det} ${t.sub} ${t.bucket}`.toLowerCase().includes(s)))
            .sort((a, b) => (a.date === b.date ? b.id - a.id : b.date.localeCompare(a.date)));
    }, [txs, q, bucket, month, vf]);
    const total = rows.filter((t) => t.bucket !== SALDO && t.bucket !== INCOME).reduce((s, t) => s + t.val, 0);
    const shown = rows.slice(0, limit);
    const groups: { date: string; items: Tx[] }[] = [];
    for (const t of shown) {
        const g = groups[groups.length - 1];
        if (g && g.date === t.date) g.items.push(t);
        else groups.push({ date: t.date, items: [t] });
    }

    return (
        <div>
            <h2 style={{ fontSize: 20, margin: '4px 0 12px' }}>Movimenti</h2>
            <VerBookmark txs={txs} onReconcile={onReconcile} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                <div style={{ flex: '2 1 220px', position: 'relative' }}>
                    <label htmlFor="q" style={{ position: 'absolute', left: -9999 }}>
                        Cerca
                    </label>
                    <span style={{ position: 'absolute', left: 10, top: 12 }}>
                        <Icon name="search" size={18} color={C.muted} />
                    </span>
                    <input id="q" placeholder="Cerca dettaglio o categoria" value={q} onChange={(e) => { setQ(e.target.value); setLimit(80); }} style={{ ...input, paddingLeft: 36 }} />
                </div>
                <select aria-label="Bucket" value={bucket} onChange={(e) => setBucket(e.target.value)} style={{ ...input, flex: '1 1 140px', width: 'auto' }}>
                    <option value="">Tutti i bucket</option>
                    {config.order.map((b) => (
                        <option key={b} value={b}>{b}</option>
                    ))}
                </select>
                <select aria-label="Mese" value={month} onChange={(e) => setMonth(e.target.value)} style={{ ...input, flex: '1 1 150px', width: 'auto' }}>
                    <option value="">Tutti i mesi</option>
                    {months.map((m) => (
                        <option key={m} value={m}>{monthLabel(m)}</option>
                    ))}
                </select>
                <select aria-label="Verifica" value={vf} onChange={(e) => setVf(e.target.value as '' | 'todo' | 'done')} style={{ ...input, flex: '1 1 150px', width: 'auto' }}>
                    <option value="">Verificati e non</option>
                    <option value="todo">Da verificare</option>
                    <option value="done">Verificati</option>
                </select>
            </div>
            <p style={{ fontSize: 13, color: C.muted, margin: '0 0 8px' }}>
                {rows.length.toLocaleString('it-IT')} movimenti · spese <span style={num}>{fmt(total)}</span>
            </p>
            {rows.length === 0 && <p style={{ color: C.muted }}>Nessun movimento trovato.</p>}
            {groups.map((g) => (
                <div key={g.date}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.muted, padding: '14px 0 4px', borderBottom: `1px solid ${C.rule}` }}>{dayLabel(g.date)}</div>
                    {g.items.map((t) => (
                        <TxRow key={t.id} t={t} onEdit={onEdit} onToggle={store.toggleVerified} />
                    ))}
                </div>
            ))}
            {rows.length > limit && (
                <div style={{ textAlign: 'center', marginTop: 16 }}>
                    <button style={btn('ghost')} onClick={() => setLimit(limit + 150)}>
                        Mostra altri
                    </button>
                </div>
            )}
        </div>
    );
}
