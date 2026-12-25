import React, { useEffect } from 'react';

export const C = {
    bg: '#FAF8F4',
    surface: '#FFFFFF',
    ink: '#1F2328',
    muted: '#5B616B',
    rule: '#E4E0D8',
    soft: '#F2EFE8',
    accent: '#0F5C5A',
    accentSoft: '#E3EFEE',
    amber: '#9A5B00',
    red: '#B42318',
    green: '#1E7B47',
};

export const font = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const num: React.CSSProperties = { fontVariantNumeric: 'tabular-nums' };

export const btn = (kind: 'primary' | 'ghost' | 'danger' = 'primary'): React.CSSProperties => ({
    fontFamily: font,
    fontSize: 15,
    fontWeight: 600,
    borderRadius: 10,
    padding: '10px 16px',
    cursor: 'pointer',
    border: kind === 'ghost' ? `1px solid ${C.rule}` : 'none',
    background: kind === 'primary' ? C.accent : kind === 'danger' ? C.red : C.surface,
    color: kind === 'ghost' ? C.ink : '#fff',
});

export const input: React.CSSProperties = {
    fontFamily: font,
    fontSize: 16,
    padding: '10px 12px',
    borderRadius: 10,
    border: `1px solid ${C.rule}`,
    background: C.surface,
    color: C.ink,
    width: '100%',
    boxSizing: 'border-box',
    height: 44,
};

export const label: React.CSSProperties = { fontSize: 13, color: C.muted, fontWeight: 600, display: 'block', marginBottom: 6 };

export function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            style={{
                fontFamily: font,
                fontSize: 14,
                padding: '7px 12px',
                borderRadius: 999,
                border: `1px solid ${on ? C.accent : C.rule}`,
                background: on ? C.accent : C.surface,
                color: on ? '#fff' : C.ink,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
            }}
        >
            {children}
        </button>
    );
}

export function Bar({ value, max, mark }: { value: number; max: number; mark?: number }) {
    const ratio = max > 0 ? value / max : value > 0 ? 2 : 0;
    const color = ratio > 1 ? C.red : ratio > 0.85 ? C.amber : C.accent;
    const w = Math.min(ratio, 1) * 100;
    return (
        <div style={{ position: 'relative', height: 6, background: C.soft, borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ width: `${w}%`, height: '100%', background: color, borderRadius: 3 }} />
            {mark !== undefined && max > 0 && mark / max <= 1 && (
                <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${(mark / max) * 100}%`, width: 2, background: C.ink, opacity: 0.35 }} />
            )}
        </div>
    );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
    useEffect(() => {
        const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', h);
        return () => window.removeEventListener('keydown', h);
    }, [onClose]);
    return (
        <div
            onClick={onClose}
            style={{ position: 'fixed', inset: 0, background: 'rgba(31,35,40,0.35)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 50 }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: C.surface,
                    width: '100%',
                    maxWidth: 560,
                    maxHeight: '92vh',
                    overflowY: 'auto',
                    borderRadius: '16px 16px 0 0',
                    padding: '16px 18px 24px',
                    boxSizing: 'border-box',
                    fontFamily: font,
                    color: C.ink,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <h2 style={{ margin: 0, fontSize: 18 }}>{title}</h2>
                    <button aria-label="Chiudi" onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 6 }}>
                        <Icon name="close" />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
}

export type IconName = 'plus' | 'close' | 'left' | 'right' | 'home' | 'list' | 'chart' | 'gear' | 'search' | 'check' | 'down' | 'up' | 'edit' | 'trash';
const paths: Record<IconName, string> = {
    plus: 'M12 5v14M5 12h14',
    close: 'M6 6l12 12M18 6L6 18',
    left: 'M15 6l-6 6 6 6',
    right: 'M9 6l6 6-6 6',
    home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
    search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-4.3-4.3',
    check: 'M5 12l5 5L20 7',
    down: 'M6 9l6 6 6-6',
    up: 'M18 15l-6-6-6 6',
    edit: 'M4 20h4L19 9l-4-4L4 16v4z',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
};
export function Icon({ name, size = 20, color = C.ink }: { name: IconName; size?: number; color?: string }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={paths[name]} />
        </svg>
    );
}

export type ToastT = { msg: string; undo?: () => void } | null;
export function Toast({ toast, onDone }: { toast: ToastT; onDone: () => void }) {
    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(onDone, 5000);
        return () => clearTimeout(t);
    }, [toast, onDone]);
    if (!toast) return null;
    return (
        <div
            role="status"
            style={{
                position: 'fixed',
                left: '50%',
                transform: 'translateX(-50%)',
                bottom: 88,
                background: C.ink,
                color: '#fff',
                borderRadius: 10,
                padding: '10px 14px',
                display: 'flex',
                gap: 14,
                alignItems: 'center',
                fontFamily: font,
                fontSize: 14,
                zIndex: 60,
                maxWidth: 'calc(100vw - 32px)',
            }}
        >
            <span>{toast.msg}</span>
            {toast.undo && (
                <button
                    onClick={() => {
                        toast.undo?.();
                        onDone();
                    }}
                    style={{ background: 'none', border: 'none', color: '#9FE0DA', fontWeight: 700, cursor: 'pointer', fontSize: 14 }}
                >
                    Annulla
                </button>
            )}
        </div>
    );
}

export const sectionTitle: React.CSSProperties = { fontSize: 15, fontWeight: 700, margin: '0 0 10px' };
export const section: React.CSSProperties = { borderTop: `1px solid ${C.rule}`, padding: '18px 0' };
