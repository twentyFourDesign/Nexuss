import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Banner, Button, Card, Field, Header, Icon, Row, Screen, T } from '../../../components/ui';
import { createOrg, NEEDS_ACCOUNT, ORG_TYPES, type OrgType } from '../../../lib/orgs';
import { useStore } from '../../../lib/store';
import { color } from '../../../theme';

export default function NewOrg() {
  const mode = useStore((s) => s.mode);
  const [type, setType] = useState<OrgType>('corporate');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [founded, setFounded] = useState('');
  const [about, setAbout] = useState('');
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Enter the organization name.';
    if (founded && !/^\d{4}$/.test(founded)) e.founded = 'Use 4 digits, like 1961.';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try { const id = await createOrg({ name: name.trim(), type, city: city.trim() || null, founded_year: founded ? +founded : null, about: about.trim(), website: null }); router.replace(`/orgs/${id}/verify`); }
    catch (x) { setErr({ form: (x as Error).message }); setBusy(false); }
  };

  return (
    <Screen footer={<Button title="Continue to verification" onPress={save} busy={busy} disabled={mode !== 'cloud'} />}>
      <Header back="Back" title="Create an organization page" sub="Who is this page for?" />
      {mode !== 'cloud' ? <Banner><T v="body">{NEEDS_ACCOUNT}</T></Banner> : null}
      {err.form ? <Banner tone="red"><T v="body">{err.form}</T></Banner> : null}
      <View style={{ gap: 8, marginBottom: 16 }}>
        {ORG_TYPES.map((t) => (
          <Card key={t.id} onPress={() => setType(t.id)} accessibilityLabel={t.label} style={type === t.id ? { borderColor: color.emerald, borderWidth: 2, backgroundColor: color.emeraldTint } : undefined}>
            <Row gap={12}>
              <Icon name={t.icon} color={color.emerald} />
              <View style={{ flex: 1 }}><T v="h3">{t.label}</T><T v="caption">{t.sub}</T></View>
              {type === t.id ? <Icon name="check" color={color.emerald} /> : null}
            </Row>
          </Card>
        ))}
      </View>
      <Field label="Name" value={name} onChangeText={setName} error={err.name} placeholder="Okoro & Sons Ltd" maxLength={120} />
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label="Town or city" value={city} onChangeText={setCity} flex={1.4} />
        <Field label="Founded" value={founded} onChangeText={(v) => setFounded(v.replace(/\D/g, '').slice(0, 4))} error={err.founded} keyboardType="number-pad" placeholder="1961" flex={1} />
      </Row>
      <Field label="About (optional)" value={about} onChangeText={setAbout} multiline maxLength={2000} placeholder="What you do and how you began." />
      <Banner icon="lock"><T v="caption">{"Organization pages share their own history and memorable dates. They cannot see anyone's family tree."}</T></Banner>
    </Screen>
  );
}
