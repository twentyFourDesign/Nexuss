import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Banner, Button, Card, Field, Header, Screen, T } from '../components/ui';
import { acceptInvite, previewInvite } from '../lib/circle';
import { useStore } from '../lib/store';

export default function Join() {
  const params = useLocalSearchParams<{ code?: string }>();
  const mode = useStore((s) => s.mode);
  const [code, setCode] = useState((params.code ?? '').toUpperCase());
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof previewInvite>> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const check = async () => {
    const c = code.replace(/\s/g, '').toUpperCase();
    if (c.length !== 8) { setErr('Invite codes have 8 letters and numbers.'); return; }
    setBusy(true); setErr(null);
    try {
      const p = await previewInvite(c);
      if (!p) setErr('That code does not exist. Check it with the person who sent it.');
      else if (!p.valid) setErr('That code has expired or was already used. Ask for a new one.');
      else setPreview(p);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const join = async () => {
    setBusy(true); setErr(null);
    try { await acceptInvite(code.replace(/\s/g, '').toUpperCase()); router.replace('/setup'); }
    catch (e) { setErr((e as Error).message); setBusy(false); }
  };

  if (mode !== 'cloud') {
    return (
      <Screen>
        <Header back="Back" title="Join a family tree" />
        <Banner><T v="body">{"Joining a relative's tree needs an account. Leave the sample family and sign in first."}</T></Banner>
      </Screen>
    );
  }

  return (
    <Screen maxWidth={560} footer={preview ? <Button title={`Join ${preview.tree_name}`} onPress={join} busy={busy} /> : <Button title="Check code" onPress={check} busy={busy} />}>
      <Header back="Back" title="Join a family tree" sub="Enter the code a relative sent you." />
      <Field label="Invite code" value={code} onChangeText={(v) => { setCode(v.toUpperCase().slice(0, 9)); setPreview(null); setErr(null); }} error={err}
        autoCapitalize="characters" autoCorrect={false} placeholder="ABCD2345" style={{ letterSpacing: 4, fontSize: 20 }} onSubmitEditing={check} />
      {preview ? (
        <Card>
          <T v="eyebrow">You are invited</T>
          <T v="h2" style={{ marginTop: 4 }}>{preview.tree_name}</T>
          <T v="muted" style={{ marginTop: 4 }}>
            {preview.invited_by ? `From ${preview.invited_by}. ` : ''}You will be able to {preview.role === 'editor' ? 'add and change people, stories and photos' : 'see the tree and stories'}.
          </T>
        </Card>
      ) : null}
    </Screen>
  );
}
