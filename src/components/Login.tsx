import { useState } from 'react';
import { supabase } from '../supabase';
import { btn, C, font, input, label } from './ui';

export function Login() {
    const [email, setEmail] = useState('');
    const [pwd, setPwd] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');

    const signIn = async () => {
        if (!email.trim() || !pwd) return setErr('Inserisci email e password.');
        setBusy(true);
        setErr('');
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pwd });
        setBusy(false);
        if (error) setErr(error.message === 'Invalid login credentials' ? 'Email o password non corretti.' : error.message);
    };

    return (
        <div style={{ fontFamily: font, background: C.bg, color: C.ink, minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16, boxSizing: 'border-box' }}>
            <div style={{ width: '100%', maxWidth: 360 }}>
                <h1 style={{ fontSize: 24, margin: '0 0 4px' }}>Le mie spese</h1>
                <p style={{ color: C.muted, fontSize: 14, margin: '0 0 20px' }}>Accedi per vedere i tuoi movimenti.</p>
                <label style={label} htmlFor="em">Email</label>
                <input id="em" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} style={input} />
                <div style={{ height: 12 }} />
                <label style={label} htmlFor="pw">Password</label>
                <input id="pw" type="password" autoComplete="current-password" value={pwd} onChange={(e) => setPwd(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void signIn()} style={input} />
                {err && <p style={{ color: C.red, fontSize: 14, margin: '12px 0 0' }}>{err}</p>}
                <button style={{ ...btn('primary'), width: '100%', marginTop: 18 }} onClick={() => void signIn()} disabled={busy}>
                    {busy ? 'Accesso…' : 'Accedi'}
                </button>
            </div>
        </div>
    );
}
