import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useLoad } from '../../../../components/history';
import { StatusTag } from '../../../../components/orgs';
import { Banner, Button, Card, Field, Header, Row, Screen, T } from '../../../../components/ui';
import { getOrg, ORG_TYPES, updateOrg, uploadProof, type Org } from '../../../../lib/orgs';
import { color } from '../../../../theme';

export default function VerifyOrg() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, reload } = useLoad(() => getOrg(id), [id]);
  const org = data?.org;
  if (!org) return <Screen><Header back="Back" title="Verify your organization" /></Screen>;
  return <VerifyForm key={org.id + org.verification_status} org={org} reload={reload} />;
}

function VerifyForm({ org, reload }: { org: Org; reload: () => void }) {
  const t = ORG_TYPES.find((x) => x.id === org.type)!;
  const [reg, setReg] = useState(org.reg_number ?? '');
  const [email, setEmail] = useState(org.official_email ?? '');
  const [role, setRole] = useState(org.contact_role ?? '');
  const [note, setNote] = useState(org.proof_note ?? '');
  const [file, setFile] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const locked = org.verification_status === 'pending' || org.verification_status === 'verified';

  const pick = async () => { setErr({}); try { const n = await uploadProof(org.id); if (n) setFile(n); } catch (e) { setErr({ file: (e as Error).message }); } };
  const submit = async () => {
    const e: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) e.email = 'Enter the official email address.';
    if (org.type === 'government' && !/\.gov\.ng$/i.test(email.trim())) e.email = 'Government pages verify with an official .gov.ng email.';
    if ((org.type === 'corporate' || org.type === 'ngo') && reg.trim().length < 4) e.reg = org.type === 'ngo' ? 'Enter the CAC trustees (IT) number.' : 'Enter the CAC RC number.';
    if (org.type === 'social' && note.trim().length < 10) e.note = 'Give the names and roles of two officers.';
    if (org.type !== 'government' && !file && !org.proof_path) e.file = 'Upload the document.';
    if (!role.trim()) e.role = 'Your role in the organization.';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await updateOrg(org.id, { reg_number: reg.trim() || null, official_email: email.trim(), contact_role: role.trim(), proof_note: note.trim() || null, verification_status: 'pending' });
      reload(); setBusy(false);
      router.replace(`/orgs/${org.id}`);
    } catch (x) { setErr({ form: (x as Error).message }); setBusy(false); }
  };

  return (
    <Screen footer={locked ? undefined : <Button title="Submit for verification" onPress={submit} busy={busy} />}>
      <Header back="Back" title="Verify your organization" sub={`${t.label} · ${org.name}`} />
      <View style={{ marginBottom: 12 }}><StatusTag s={org.verification_status} /></View>
      {org.verification_note ? <Banner icon="msg"><T v="body">Note from Nexuss: {org.verification_note}</T></Banner> : null}
      {err.form ? <Banner tone="red"><T v="body">{err.form}</T></Banner> : null}
      {locked ? <Banner tone="green"><T v="body">{org.verification_status === 'verified' ? 'Your organization is verified.' : 'Thanks. Nexuss usually checks within 3 working days.'}</T></Banner> : null}
      <Card style={{ marginBottom: 14 }}><T v="caption">What we need for a {t.label.toLowerCase()} page: {t.proof}.</T></Card>
      {org.type === 'corporate' || org.type === 'ngo' ? <Field label={org.type === 'ngo' ? 'CAC trustees (IT) number' : 'CAC RC number'} value={reg} onChangeText={setReg} error={err.reg} editable={!locked} placeholder={org.type === 'ngo' ? 'IT 123456' : 'RC 123456'} /> : null}
      <Field label="Official email" value={email} onChangeText={setEmail} error={err.email} editable={!locked} autoCapitalize="none" keyboardType="email-address" placeholder={org.type === 'government' ? 'info@agency.gov.ng' : 'info@company.ng'} />
      <Field label="Your role" value={role} onChangeText={setRole} error={err.role} editable={!locked} placeholder="Head of Communications" />
      {org.type === 'social' ? <Field label="Two officers (names and roles)" value={note} onChangeText={setNote} error={err.note} editable={!locked} multiline placeholder="Chief A. Bello, President. Mrs B. Eze, Secretary." /> : null}
      {org.type !== 'government' ? (
        <Card style={{ borderStyle: 'dashed', borderColor: err.file ? color.danger : color.line }}>
          <Row>
            <View style={{ flex: 1 }}><T v="h3">{org.type === 'social' ? 'Letter on your letterhead' : org.type === 'ngo' ? 'Certificate of incorporation (trustees)' : 'Certificate of incorporation'}</T>
              <T v="caption">{file ? `Uploaded: ${file}` : org.proof_path ? 'Uploaded' : 'PDF or photo, up to 10 MB'}</T></View>
            {!locked ? <Button title={file || org.proof_path ? 'Replace' : 'Upload'} kind="secondary" small onPress={pick} style={{ paddingHorizontal: 14 }} /> : null}
          </Row>
          {err.file ? <T v="caption" style={{ color: color.danger, marginTop: 6 }}>{err.file}</T> : null}
        </Card>
      ) : null}
    </Screen>
  );
}
