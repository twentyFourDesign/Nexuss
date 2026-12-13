import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Field, Header, Screen } from '../../../components/ui';
import { joinTeam } from '../../../lib/orgs';

export default function JoinTeam() {
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (code.replace(/\s/g, '').length !== 8) { setErr('Team codes have 8 letters and numbers.'); return; }
    setBusy(true); setErr(null);
    try { const id = await joinTeam(code.replace(/\s/g, '')); router.replace(`/orgs/${id}`); } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  return (
    <Screen maxWidth={560} footer={<Button title="Join the team" onPress={go} busy={busy} />}>
      <Header back="Back" title="Join an organization's team" sub="Enter the code the page owner gave you." />
      <Field label="Team code" value={code} onChangeText={(v) => { setCode(v.toUpperCase().slice(0, 9)); setErr(null); }} error={err} autoCapitalize="characters" autoCorrect={false} placeholder="ABCD2345" style={{ letterSpacing: 4, fontSize: 20 }} />
    </Screen>
  );
}
