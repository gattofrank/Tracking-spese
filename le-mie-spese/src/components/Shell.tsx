import { useCallback, useState } from 'react';
import { useStore } from '../store';
import { Tx, todayISO, monthKey } from '../model';
import { C, font, Icon, IconName, Toast, ToastT } from './ui';
import { MonthView } from './MonthView';
import { TxSheet, TxDraft } from './TxSheet';
import { TxList } from './TxList';
import { Analysis } from './Analysis';
import { Settings } from './Settings';
import { Reconcile } from './Reconcile';
import { Backup } from './Backup';

type View = 'mese' | 'movimenti' | 'analisi' | 'impostazioni';
const tabs: { id: View; label: string; icon: IconName }[] = [
    { id: 'mese', label: 'Mese', icon: 'home' },
    { id: 'movimenti', label: 'Movimenti', icon: 'list' },
    { id: 'analisi', label: 'Analisi', icon: 'chart' },
    { id: 'impostazioni', label: 'Impostazioni', icon: 'gear' },
];

export function Shell({ uid, onSignOut }: { uid: string; onSignOut: () => void }) {
    const store = useStore(uid);
    const [view, setView] = useState<View>('mese');
    const [month, setMonth] = useState(monthKey(todayISO()));
    const [draft, setDraft] = useState<TxDraft | null>(null);
    const [toast, setToast] = useState<ToastT>(null);
    const [reconcile, setReconcile] = useState(false);
    const clearToast = useCallback(() => setToast(null), []);

    const openNew = (p?: Partial<TxDraft>) => setDraft({ date: todayISO(), bucket: '', sub: '', det: '', val: '', ...p });
    const openEdit = (t: Tx) => setDraft({ id: t.id, date: t.date, bucket: t.bucket, sub: t.sub, det: t.det, val: String(t.val).replace('.', ','), inSaldo: !!t.inSaldo });

    const onSave = (t: Omit<Tx, 'id'> & { id?: number }) => {
        if (t.id !== undefined) {
            const prev = store.txs.find((o) => o.id === t.id);
            store.updateTx(t as Tx);
            setToast({ msg: 'Movimento aggiornato', undo: prev ? () => store.updateTx(prev) : undefined });
        } else {
            const tx = store.addTx(t);
            setToast({ msg: 'Movimento salvato', undo: () => store.deleteTx(tx.id) });
        }
        setDraft(null);
    };
    const onDelete = (id: number) => {
        const prev = store.txs.find((o) => o.id === id);
        store.deleteTx(id);
        setDraft(null);
        if (prev) setToast({ msg: 'Movimento eliminato', undo: () => store.restoreTx(prev) });
    };

    if (store.status === 'loading' || store.status === 'importing') {
        return (
            <div style={{ fontFamily: font, background: C.bg, color: C.ink, minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
                <p style={{ color: C.muted }}>{store.status === 'importing' ? 'Importo i movimenti dal tuo Excel…' : 'Carico i tuoi dati…'}</p>
            </div>
        );
    }

    return (
        <div style={{ fontFamily: font, background: C.bg, color: C.ink, minHeight: '100vh' }}>
            <div style={{ maxWidth: 880, margin: '0 auto', padding: '16px 16px 110px', boxSizing: 'border-box' }}>
                <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                    <h1 style={{ fontSize: 22, margin: 0 }}>Le mie spese</h1>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ fontSize: 12, color: store.status === 'error' ? C.red : C.muted }}>
                            {store.status === 'saving' ? 'Salvataggio…' : store.status === 'error' ? 'Non salvato' : 'Salvato'}
                        </span>
                        <button onClick={onSignOut} style={{ border: `1px solid ${C.rule}`, background: C.surface, color: C.ink, borderRadius: 8, padding: '5px 10px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
                            Esci
                        </button>
                    </span>
                </header>
                {store.error && (
                    <div role="alert" style={{ border: `1px solid ${C.red}`, color: C.red, borderRadius: 10, padding: '10px 12px', fontSize: 14, marginBottom: 12 }}>
                        {store.error}
                    </div>
                )}
                {store.txs.length === 0 && store.status !== 'error' && (
                    <div style={{ border: `1px solid ${C.rule}`, borderRadius: 12, padding: '4px 16px', marginBottom: 16, background: C.surface }}>
                        <p style={{ margin: '14px 0 0', fontSize: 15 }}>Non ci sono ancora movimenti. Carica il file di backup esportato dalla app precedente.</p>
                        <Backup store={store} setToast={setToast} />
                    </div>
                )}
                {view === 'mese' && <MonthView store={store} month={month} setMonth={setMonth} onNew={openNew} onEdit={openEdit} setToast={setToast} onReconcile={() => setReconcile(true)} />}
                {view === 'movimenti' && <TxList store={store} onEdit={openEdit} onReconcile={() => setReconcile(true)} />}
                {view === 'analisi' && <Analysis store={store} month={month} />}
                {view === 'impostazioni' && <Settings store={store} setToast={setToast} />}
            </div>

            <button
                onClick={() => openNew()}
                style={{
                    position: 'fixed',
                    right: 'max(16px, calc(50vw - 424px))',
                    bottom: 78,
                    background: C.accent,
                    color: '#fff',
                    border: 'none',
                    borderRadius: 999,
                    padding: '13px 18px',
                    fontSize: 15,
                    fontWeight: 700,
                    display: 'flex',
                    gap: 8,
                    alignItems: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 4px 14px rgba(15,92,90,0.3)',
                    fontFamily: font,
                    zIndex: 40,
                }}
            >
                <Icon name="plus" color="#fff" /> Nuovo movimento
            </button>

            <nav style={{ position: 'fixed', left: 0, right: 0, bottom: 0, background: C.surface, borderTop: `1px solid ${C.rule}`, zIndex: 30 }}>
                <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex' }}>
                    {tabs.map((t) => {
                        const on = view === t.id;
                        return (
                            <button
                                key={t.id}
                                onClick={() => setView(t.id)}
                                style={{
                                    flex: 1,
                                    border: 'none',
                                    background: 'none',
                                    padding: '8px 4px 10px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 3,
                                    cursor: 'pointer',
                                    color: on ? C.accent : C.muted,
                                    fontWeight: on ? 700 : 500,
                                    fontSize: 12,
                                    fontFamily: font,
                                }}
                            >
                                <Icon name={t.icon} color={on ? C.accent : C.muted} />
                                {t.label}
                            </button>
                        );
                    })}
                </div>
            </nav>

            {draft && <TxSheet draft={draft} store={store} onClose={() => setDraft(null)} onSave={onSave} onDelete={onDelete} />}
            {reconcile && <Reconcile store={store} onClose={() => setReconcile(false)} setToast={setToast} />}
            <Toast toast={toast} onDone={clearToast} />
        </div>
    );
}
