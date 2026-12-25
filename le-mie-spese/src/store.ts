import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { Config, DEFAULT_CONFIG, Tx } from './model';

type Row = { user_id: string; id: number; data: string; bucket: string; sub: string; dettaglio: string; valore: number; verificato: boolean; in_saldo: boolean };

const toRow = (uid: string, t: Tx): Row => ({ user_id: uid, id: t.id, data: t.date, bucket: t.bucket, sub: t.sub, dettaglio: t.det, valore: t.val, verificato: !!t.ver, in_saldo: !!t.inSaldo });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fromRow = (r: any): Tx => ({
    id: Number(r.id),
    date: String(r.data).slice(0, 10),
    bucket: String(r.bucket),
    sub: String(r.sub),
    det: String(r.dettaglio ?? ''),
    val: Number(r.valore) || 0,
    ...(r.in_saldo ? { inSaldo: true } : {}),
    ...(r.verificato ? { ver: true } : {}),
});
const errMsg = (e: unknown) => (e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : 'Errore sconosciuto');
function chunks<T>(a: T[], n = 500): T[][] {
    const out: T[][] = [];
    for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
    return out;
}

async function loadAll(uid: string): Promise<Tx[]> {
    const out: Tx[] = [];
    for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from('movimenti').select('*').eq('user_id', uid).order('id').range(from, from + 999);
        if (error) throw error;
        out.push(...(data ?? []).map(fromRow));
        if (!data || data.length < 1000) break;
    }
    return out;
}

export type Status = 'loading' | 'importing' | 'ready' | 'saving' | 'error';

export function useStore(uid: string) {
    const [txs, setTxs] = useState<Tx[]>([]);
    const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);
    const [status, setStatus] = useState<Status>('loading');
    const [error, setError] = useState<string | null>(null);
    const nextId = useRef(1);
    const txRef = useRef<Tx[]>([]);
    const queue = useRef<Promise<void>>(Promise.resolve());
    const pendingN = useRef(0);

    /** Ids grow with time, so entries added on different devices do not collide. */
    const newId = () => {
        const id = Math.max(nextId.current, Date.now());
        nextId.current = id + 1;
        return id;
    };

    /** Writes run one after another, in order. */
    const run = useCallback((fn: () => Promise<void>) => {
        pendingN.current++;
        setStatus('saving');
        queue.current = queue.current.then(fn).then(
            () => {
                pendingN.current--;
                if (!pendingN.current) {
                    setError(null);
                    setStatus('ready');
                }
            },
            (e) => {
                pendingN.current--;
                setError('Salvataggio non riuscito. ' + errMsg(e));
                setStatus('error');
            },
        );
    }, []);

    const load = useCallback(async () => {
        const [all, cfgRes] = await Promise.all([loadAll(uid), supabase.from('impostazioni').select('config').eq('user_id', uid).maybeSingle()]);
        if (cfgRes.error) throw cfgRes.error;
        txRef.current = all;
        setTxs(all);
        nextId.current = Math.max(nextId.current, all.reduce((m, t) => Math.max(m, t.id), 0) + 1);
        const cfg = cfgRes.data?.config as Partial<Config> | undefined;
        if (cfg) setConfig({ ...DEFAULT_CONFIG, ...cfg });
    }, [uid]);

    useEffect(() => {
        let alive = true;
        load()
            .then(() => alive && setStatus('ready'))
            .catch((e) => {
                if (!alive) return;
                setError('Non riesco a leggere i dati. ' + errMsg(e));
                setStatus('error');
            });
        // Back on the app (e.g. after using the other device): reload the latest data
        const onVis = () => {
            if (document.visibilityState === 'visible' && pendingN.current === 0) load().catch(() => undefined);
        };
        document.addEventListener('visibilitychange', onVis);
        return () => {
            alive = false;
            document.removeEventListener('visibilitychange', onVis);
        };
    }, [load]);

    const commit = useCallback(
        (next: Tx[], touched: Tx[]) => {
            txRef.current = next;
            setTxs(next);
            const byId = new Map(next.map((t) => [t.id, t]));
            const ids = [...new Set(touched.map((t) => t.id))];
            const ups = ids.filter((id) => byId.has(id)).map((id) => toRow(uid, byId.get(id) as Tx));
            const dels = ids.filter((id) => !byId.has(id));
            run(async () => {
                for (const c of chunks(ups)) {
                    const { error: e } = await supabase.from('movimenti').upsert(c, { onConflict: 'user_id,id' });
                    if (e) throw e;
                }
                for (const c of chunks(dels)) {
                    const { error: e } = await supabase.from('movimenti').delete().eq('user_id', uid).in('id', c);
                    if (e) throw e;
                }
            });
        },
        [uid, run],
    );

    const addTx = useCallback(
        (t: Omit<Tx, 'id'>) => {
            const tx = { ...t, id: newId() };
            commit([...txRef.current, tx], [tx]);
            return tx;
        },
        [commit],
    );

    const updateTx = useCallback(
        (t: Tx) => {
            const old = txRef.current.find((o) => o.id === t.id);
            commit(
                txRef.current.map((o) => (o.id === t.id ? t : o)),
                old ? [old, t] : [t],
            );
        },
        [commit],
    );

    const deleteTx = useCallback(
        (id: number) => {
            const old = txRef.current.find((o) => o.id === id);
            if (!old) return;
            commit(
                txRef.current.filter((o) => o.id !== id),
                [old],
            );
        },
        [commit],
    );

    const toggleVerified = useCallback(
        (id: number) => {
            const old = txRef.current.find((o) => o.id === id);
            if (!old) return;
            const n = { ...old, ver: !old.ver };
            commit(
                txRef.current.map((o) => (o.id === id ? n : o)),
                [n],
            );
        },
        [commit],
    );

    /** Mark matched entries as verified, apply corrections to linked entries and add the missing ones, in a single save. */
    const reconcileApply = useCallback(
        (verIds: number[], adds: Omit<Tx, 'id'>[], updates: Tx[] = []) => {
            const s = new Set(verIds);
            const up = new Map(updates.map((u) => [u.id, u]));
            const touched: Tx[] = [];
            const prev: Tx[] = [];
            const next = txRef.current.map((t) => {
                const u = up.get(t.id);
                if (u) {
                    prev.push(t);
                    touched.push(t, u);
                    return u;
                }
                if (s.has(t.id) && !t.ver) {
                    const n = { ...t, ver: true };
                    touched.push(n);
                    return n;
                }
                return t;
            });
            const added = adds.map((a) => ({ ...a, id: newId() }));
            commit([...next, ...added], [...touched, ...added]);
            return { verified: verIds.filter((id) => !up.has(id)), added: added.map((a) => a.id), prev };
        },
        [commit],
    );

    const undoReconcile = useCallback(
        (verIds: number[], addedIds: number[], prevTx: Tx[] = []) => {
            const v = new Set(verIds);
            const a = new Set(addedIds);
            const p = new Map(prevTx.map((t) => [t.id, t]));
            const touched: Tx[] = [];
            const next: Tx[] = [];
            for (const t of txRef.current) {
                if (a.has(t.id)) {
                    touched.push(t);
                    continue;
                }
                const old = p.get(t.id);
                if (old) {
                    touched.push(t, old);
                    next.push(old);
                } else if (v.has(t.id)) {
                    const n = { ...t, ver: false };
                    touched.push(n);
                    next.push(n);
                } else next.push(t);
            }
            commit(next, touched);
        },
        [commit],
    );

    const restoreTx = useCallback(
        (t: Tx) => {
            commit([...txRef.current.filter((o) => o.id !== t.id), t], [t]);
        },
        [commit],
    );

    /** Apply a bulk change (recategorize) to a set of ids. */
    const bulkUpdate = useCallback(
        (fn: (t: Tx) => Tx | null) => {
            const touched: Tx[] = [];
            const next = txRef.current.map((t) => {
                const n = fn(t);
                if (n && n !== t) {
                    touched.push(n);
                    return n;
                }
                return t;
            });
            if (touched.length) commit(next, touched);
            return touched.length;
        },
        [commit],
    );

    /** Replace every entry and the settings (backup import / undo of an import). */
    const replaceAll = useCallback(
        async (next: Tx[], cfg: Config) => {
            txRef.current = next;
            setTxs(next);
            setConfig(cfg);
            nextId.current = next.reduce((m, t) => Math.max(m, t.id), 0) + 1;
            run(async () => {
                const { error: d } = await supabase.from('movimenti').delete().eq('user_id', uid);
                if (d) throw d;
                for (const c of chunks(next.map((t) => toRow(uid, t)))) {
                    const { error: e } = await supabase.from('movimenti').insert(c);
                    if (e) throw e;
                }
                const { error: e } = await supabase.from('impostazioni').upsert({ user_id: uid, config: cfg });
                if (e) throw e;
            });
        },
        [uid, run],
    );

    const saveConfig = useCallback(
        async (c: Config) => {
            setConfig(c);
            run(async () => {
                const { error: e } = await supabase.from('impostazioni').upsert({ user_id: uid, config: c });
                if (e) throw e;
            });
        },
        [uid, run],
    );

    return { txs, config, status, error, addTx, updateTx, deleteTx, restoreTx, toggleVerified, reconcileApply, undoReconcile, bulkUpdate, saveConfig, replaceAll };
}

export type Store = ReturnType<typeof useStore>;
