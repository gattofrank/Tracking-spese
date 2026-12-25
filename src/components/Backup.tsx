import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Store } from '../store';
import { Config, dayLabel, DEFAULT_CONFIG, todayISO, Tx } from '../model';
import { btn, C, section, sectionTitle, ToastT } from './ui';

async function downloadFile(name: string, blob: Blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const HEAD = ['ID', 'Data', 'Bucket', 'Sub bucket', 'Dettaglio', 'Valore', 'Verificato', 'Già nel saldo'];
const pad = (n: number) => String(n).padStart(2, '0');

function toISO(v: unknown): string | null {
    if (v instanceof Date && !isNaN(v.getTime())) {
        const d = new Date(v.getTime() + 12 * 3600e3);
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }
    if (typeof v === 'number') {
        const p = XLSX.SSF.parse_date_code(v);
        return p ? `${p.y}-${pad(p.m)}-${pad(p.d)}` : null;
    }
    const s = String(v ?? '').trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return m ? `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}` : null;
}
const toNum = (v: unknown) => (typeof v === 'number' ? v : Number(String(v ?? '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.')));
const yes = (v: unknown) => /^(s[iì]|true|1|x)$/i.test(String(v ?? '').trim());

type Parsed = { txs: Tx[]; config: Config | null; skipped: number };

function parseBackup(buf: ArrayBuffer): Parsed {
    const wb = XLSX.read(buf, { type: 'array', cellDates: true });
    const ws = wb.Sheets['Movimenti'];
    if (!ws) throw new Error('Nel file manca il foglio "Movimenti". Usa un file esportato da questa app.');
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true });
    const head = (rows[0] ?? []).map((h) => String(h ?? '').trim());
    if (HEAD.slice(0, 6).some((h, i) => head[i] !== h)) throw new Error('Le colonne del foglio "Movimenti" non corrispondono al formato del backup.');
    const txs: Tx[] = [];
    const ids = new Set<number>();
    let skipped = 0;
    let maxId = 0;
    const pending: Omit<Tx, 'id'>[] = [];
    for (const r of rows.slice(1)) {
        if (!r || r.every((c) => c === null || c === undefined || c === '')) continue;
        const date = toISO(r[1]);
        const val = toNum(r[5]);
        const bucket = String(r[2] ?? '').trim();
        const sub = String(r[3] ?? '').trim();
        if (!date || !Number.isFinite(val) || !bucket || !sub) {
            skipped++;
            continue;
        }
        const base = { date, bucket, sub, det: String(r[4] ?? '').trim(), val: Math.round(val * 100) / 100, ...(yes(r[6]) ? { ver: true } : {}), ...(yes(r[7]) ? { inSaldo: true } : {}) };
        const id = Number(r[0]);
        if (Number.isInteger(id) && id > 0 && !ids.has(id)) {
            ids.add(id);
            maxId = Math.max(maxId, id);
            txs.push({ id, ...base });
        } else pending.push(base);
    }
    for (const p of pending) txs.push({ id: ++maxId, ...p });
    let config: Config | null = null;
    const cs = wb.Sheets['Impostazioni'];
    const raw = cs?.B1?.v;
    if (typeof raw === 'string') {
        try {
            const c = JSON.parse(raw) as Partial<Config>;
            if (c && typeof c === 'object' && c.cats && c.order) config = { ...DEFAULT_CONFIG, ...c } as Config;
        } catch {
            config = null;
        }
    }
    return { txs, config, skipped };
}

export function Backup({ store, setToast }: { store: Store; setToast: (t: ToastT) => void }) {
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [preview, setPreview] = useState<(Parsed & { name: string }) | null>(null);

    const exportXlsx = async () => {
        setErr('');
        setBusy(true);
        try {
            const sorted = [...store.txs].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
            const data = [HEAD, ...sorted.map((t) => {
                const [y, m, d] = t.date.split('-').map(Number);
                return [t.id, new Date(y, m - 1, d, 12), t.bucket, t.sub, t.det, t.val, t.ver ? 'Sì' : 'No', t.inSaldo ? 'Sì' : 'No'];
            })];
            const ws = XLSX.utils.aoa_to_sheet(data, { cellDates: true, dateNF: 'dd/mm/yyyy' });
            ws['!cols'] = [{ wch: 7 }, { wch: 11 }, { wch: 14 }, { wch: 22 }, { wch: 32 }, { wch: 10 }, { wch: 10 }, { wch: 12 }];
            const cs = XLSX.utils.aoa_to_sheet([['config', JSON.stringify(store.config)], ['Non modificare questo foglio: serve per reimportare le impostazioni.']]);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Movimenti');
            XLSX.utils.book_append_sheet(wb, cs, 'Impostazioni');
            const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
            await downloadFile(`le-mie-spese-backup-${todayISO()}.xlsx`, new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
        } catch (e) {
            setErr('Esportazione non riuscita. ' + (e instanceof Error ? e.message : ''));
        } finally {
            setBusy(false);
        }
    };

    const onFile = async (f: File | undefined) => {
        if (!f) return;
        setErr('');
        try {
            const p = parseBackup(await f.arrayBuffer());
            if (!p.txs.length) throw new Error('Il file non contiene movimenti validi.');
            setPreview({ ...p, name: f.name });
        } catch (e) {
            setPreview(null);
            setErr(e instanceof Error ? e.message : 'File non leggibile.');
        }
    };

    const confirmImport = () => {
        if (!preview) return;
        const prevTxs = store.txs;
        const prevCfg = store.config;
        void store.replaceAll(preview.txs, preview.config ?? store.config);
        setPreview(null);
        setToast({ msg: `Backup caricato: ${preview.txs.length} movimenti`, undo: () => void store.replaceAll(prevTxs, prevCfg) });
    };

    const range = preview ? preview.txs.reduce((a, t) => [t.date < a[0] ? t.date : a[0], t.date > a[1] ? t.date : a[1]], [preview.txs[0].date, preview.txs[0].date]) : null;

    return (
        <div style={section}>
            <h3 style={sectionTitle}>Backup</h3>
            <p style={{ fontSize: 13, color: C.muted, margin: '0 0 10px' }}>
                Esporta tutti i movimenti e le impostazioni in un file Excel. Lo stesso file si può ricaricare qui per ripristinare i dati.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button style={btn('primary')} onClick={exportXlsx} disabled={busy}>
                    {busy ? 'Preparo il file…' : 'Esporta backup (Excel)'}
                </button>
                <label style={{ ...btn('ghost'), display: 'inline-flex', alignItems: 'center' }}>
                    Importa backup
                    <input
                        type="file"
                        accept=".xlsx"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                            void onFile(e.target.files?.[0]);
                            e.target.value = '';
                        }}
                    />
                </label>
            </div>
            {err && <p style={{ color: C.red, fontSize: 14, margin: '10px 0 0' }}>{err}</p>}
            {preview && range && (
                <div style={{ marginTop: 12, border: `1px solid ${C.amber}`, borderRadius: 10, padding: '10px 12px' }}>
                    <p style={{ margin: '0 0 6px', fontSize: 14 }}>
                        <b>{preview.name}</b>: {preview.txs.length.toLocaleString('it-IT')} movimenti dal {dayLabel(range[0])} al {dayLabel(range[1])}
                        {preview.config ? ', con le impostazioni' : ', senza impostazioni (restano quelle attuali)'}.
                        {preview.skipped ? ` ${preview.skipped} righe non valide verranno saltate.` : ''}
                    </p>
                    <p style={{ margin: '0 0 10px', fontSize: 13, color: C.amber }}>
                        Sostituisce tutti i dati attuali ({store.txs.length.toLocaleString('it-IT')} movimenti). Subito dopo puoi annullare.
                    </p>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button style={btn('primary')} onClick={confirmImport}>
                            Sostituisci i dati
                        </button>
                        <button style={btn('ghost')} onClick={() => setPreview(null)}>
                            Annulla
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
