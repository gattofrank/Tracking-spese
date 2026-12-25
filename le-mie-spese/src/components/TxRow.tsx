import { dayLabel, fmt, INCOME, SALDO, Tx } from '../model';
import { C, Icon, num } from './ui';

export function TxRow({ t, onEdit, onToggle, showDate }: { t: Tx; onEdit: (t: Tx) => void; onToggle: (id: number) => void; showDate?: boolean }) {
    const ver = !!t.ver;
    const strike: React.CSSProperties = ver ? { textDecoration: 'line-through', color: C.muted } : {};
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderBottom: `1px solid ${C.soft}` }}>
            <button
                onClick={() => onToggle(t.id)}
                aria-pressed={ver}
                aria-label={ver ? 'Segna come da verificare' : 'Segna come verificato'}
                title={ver ? 'Verificato con la banca' : 'Da verificare'}
                style={{
                    width: 24,
                    height: 24,
                    flexShrink: 0,
                    borderRadius: 6,
                    border: `1.5px solid ${ver ? C.green : '#8A9099'}`,
                    background: ver ? C.green : C.surface,
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    padding: 0,
                }}
            >
                {ver && <Icon name="check" size={16} color="#fff" />}
            </button>
            <button
                onClick={() => onEdit(t)}
                style={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0, gap: 10, padding: '9px 0', border: 'none', background: 'none', cursor: 'pointer', color: C.ink, fontFamily: 'inherit', textAlign: 'left' }}
            >
                <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ...strike }}>{t.det || t.sub}</span>
                    <span style={{ fontSize: 12, color: C.muted }}>
                        {showDate ? `${dayLabel(t.date)} · ` : ''}
                        {t.bucket} › {t.sub}
                    </span>
                </span>
                <span style={{ ...num, fontWeight: 600, fontSize: 15, color: t.bucket === INCOME ? C.green : t.bucket === SALDO ? C.muted : C.ink, ...strike }}>
                    {t.bucket === INCOME ? '+' : t.bucket === SALDO ? '' : '−'}
                    {fmt(t.val)}
                </span>
            </button>
        </div>
    );
}
