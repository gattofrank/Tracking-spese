import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { Shell } from './components/Shell';
import { Login } from './components/Login';
import { C, font } from './components/ui';

document.documentElement.lang = 'it';

export default function App() {
    const [session, setSession] = useState<Session | null | undefined>(undefined);

    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => setSession(data.session));
        const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
        return () => data.subscription.unsubscribe();
    }, []);

    if (session === undefined)
        return <div style={{ fontFamily: font, background: C.bg, minHeight: '100vh', display: 'grid', placeItems: 'center', color: C.muted }}>Carico…</div>;
    if (!session) return <Login />;
    return <Shell key={session.user.id} uid={session.user.id} onSignOut={() => void supabase.auth.signOut()} />;
}
