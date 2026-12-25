import { useMemo } from 'react';
import { dayLabel, Tx, verBookmark } from '../model';
import { C } from './ui';

export function VerBookmark({ txs, onReconcile }: { txs: Tx[]; onReconcile?: () => void }) {
    const b = useMemo(() => verBookmark(txs), [txs]);
    return (
        <div style={{ borderLeft: `3px solid ${C.accent}`, background: C.accentSoft, padding: '8px 12px', borderRadius: '0 8px 8px 0', margin: '0 0 10px', fontSize: 14, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px' }}>
                {b ? (
                    <>
                        <div>
                            Copia dalla banca i movimenti dal <b>{dayLabel(b.from)}</b>
                        </div>
                        <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>Ultimo movimento verificato: {dayLabel(b.last)}</div>
                    </>
                ) : (
                    <div>Nessun movimento verificato con la banca.</div>
                )}
            </div>
            {onReconcile && (
                <button onClick={onReconcile} style={{ border: `1px solid ${C.accent}`, background: C.surface, color: C.accent, borderRadius: 10, padding: '8px 12px', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>
                    Incolla movimenti banca
                </button>
            )}
        </div>
    );
}
