import { router } from 'expo-router';
import { useState } from 'react';
import { Banner, Button, Field, Header, Screen, T } from '../../components/ui';
import { supabase } from '../../lib/supabase';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const e = email.trim().toLowerCase();
    if (!EMAIL.test(e)) { setError('Enter an email address like name@example.com.'); return; }
    setBusy(true); setError(null);
    const { error: err } = await supabase!.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
    setBusy(false);
    if (err) { setError(err.message.includes('rate') ? 'Too many tries. Wait a minute, then try again.' : 'We could not send the code. Check your connection and try again.'); return; }
    router.push({ pathname: '/code', params: { email: e } });
  };

  return (
    <Screen maxWidth={520} footer={<Button title="Send me a code" onPress={send} busy={busy} />}>
      <Header back="Back" title="Sign in or create an account" sub="We'll email you a 6-digit code. No password needed." />
      <Field label="Email" value={email} onChangeText={(v) => { setEmail(v); setError(null); }} error={error}
        autoCapitalize="none" autoComplete="email" keyboardType="email-address" inputMode="email" returnKeyType="send" onSubmitEditing={send} placeholder="name@example.com" />
      <Banner icon="lock"><T v="caption">Your family tree is private. Only people you invite can see it.</T></Banner>
    </Screen>
  );
}
