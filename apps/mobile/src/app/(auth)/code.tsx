import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { Button, Field, Header, Screen, T } from '../../components/ui';
import { bootstrapCloud } from '../../lib/sync';
import { supabase } from '../../lib/supabase';
import { color } from '../../theme';

export default function Code() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);

  const verify = async () => {
    const c = code.replace(/\D/g, '');
    if (c.length !== 6) { setError('The code has 6 digits.'); return; }
    setBusy(true); setError(null);
    const { data, error: err } = await supabase!.auth.verifyOtp({ email: email!, token: c, type: 'email' });
    if (err || !data.user) { setBusy(false); setError('That code is wrong or has expired. Check the latest email, or send a new code.'); return; }
    try {
      const { needsSelf } = await bootstrapCloud(data.user.id, data.user.email ?? email ?? null);
      router.replace(needsSelf ? '/setup' : '/');
    } catch {
      setBusy(false);
      setError('You are signed in, but we could not load your family tree. Check your connection and try again.');
    }
  };

  const resend = async () => {
    await supabase!.auth.signInWithOtp({ email: email! });
    setResent(true);
  };

  return (
    <Screen maxWidth={520} footer={<Button title="Continue" onPress={verify} busy={busy} />}>
      <Header back="Change email" title="Check your email" sub={`Enter the 6-digit code we sent to ${email}.`} />
      <Field label="Code" value={code} onChangeText={(v) => { setCode(v.replace(/\D/g, '').slice(0, 6)); setError(null); }} error={error}
        keyboardType="number-pad" inputMode="numeric" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6}
        style={{ letterSpacing: 8, fontSize: 24 }} onSubmitEditing={verify} placeholder="123456" />
      <Pressable onPress={resend} disabled={resent} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
        <T v="h3" style={{ color: resent ? color.muted : color.emerald, fontSize: 14 }}>{resent ? 'New code sent' : 'Send a new code'}</T>
      </Pressable>
    </Screen>
  );
}
