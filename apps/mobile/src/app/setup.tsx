import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { DateField, PeoplePicker } from '../components/forms';
import { Banner, Button, Chips, Field, Header, Screen, T } from '../components/ui';
import { claimPerson } from '../lib/circle';
import { canEdit, usePeople, useStore } from '../lib/store';
import type { PartialDate, Sex } from '../lib/types';
import { color } from '../theme';

/**
 * After joining or creating a tree: the user finds themselves in it ("This is me"), or adds themselves.
 * Viewers who are not in the tree can skip.
 */
export default function Setup() {
  const { mode, treeId, selfId, userId, savePerson, setSelf, skipSelf, role, treeName } = useStore();
  const people = usePeople().filter((p) => !p.linked_user_id);
  const editable = canEdit(role);
  const [step, setStep] = useState<'find' | 'new'>(people.length ? 'find' : 'new');
  const [picked, setPicked] = useState<string | null>(null);
  const [given, setGiven] = useState('');
  const [family, setFamily] = useState('');
  const [sex, setSex] = useState<Sex>('unknown');
  const [birth, setBirth] = useState<PartialDate | null | undefined>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (!mode || !treeId) return <Redirect href="/start" />;
  if (selfId) return <Redirect href="/" />;

  const claim = async () => {
    if (!picked) { setErr({ pick: 'Choose yourself from the list, or add yourself as someone new.' }); return; }
    setBusy(true);
    try { await claimPerson(picked); router.replace('/'); }
    catch (e) { setErr({ pick: (e as Error).message }); setBusy(false); }
  };
  const create = () => {
    const e: Record<string, string> = {};
    if (!given.trim()) e.given = 'Enter your first name.';
    if (!family.trim()) e.family = 'Enter your family name.';
    if (birth === undefined) e.birth = 'Check the date: the year needs 4 digits and the day must exist in that month.';
    setErr(e);
    if (Object.keys(e).length) return;
    const me = savePerson({ given_name: given.trim(), family_name: family.trim(), sex, birth_date: birth ?? null, linked_user_id: userId });
    setSelf(me.id);
    router.replace('/');
  };
  const skip = () => { skipSelf(); router.replace('/'); };

  const footer = (
    <View style={{ gap: 8 }}>
      {step === 'find' ? <Button title="This is me" onPress={claim} busy={busy} /> : editable ? <Button title="Start my tree" onPress={create} /> : null}
      <Pressable accessibilityRole="button" onPress={skip} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        <T v="h3" style={{ color: color.emerald, fontSize: 14 }}>Skip for now</T>
      </Pressable>
    </View>
  );

  return (
    <Screen maxWidth={560} footer={footer}>
      {step === 'find' ? (
        <View>
          <Header title={`Welcome to ${treeName}`} sub="Are you already in this tree? Choose yourself, so your relatives know it's you." />
          {err.pick ? <Banner tone="red"><T v="body">{err.pick}</T></Banner> : null}
          <PeoplePicker people={people} selected={picked ? [picked] : []} onToggle={(id) => { setPicked(picked === id ? null : id); setErr({}); }} single />
          {editable ? (
            <Pressable accessibilityRole="button" onPress={() => setStep('new')} style={{ minHeight: 48, justifyContent: 'center', marginTop: 8 }}>
              <T v="h3" style={{ color: color.emerald }}>{"I'm not on the list. Add me."}</T>
            </Pressable>
          ) : <T v="caption" style={{ marginTop: 10 }}>Not on the list? Ask an editor to add you, or skip for now.</T>}
        </View>
      ) : (
        <View>
          <Header title="Welcome to Nexuss" sub="Start your tree with yourself. You can add parents and grandparents next." />
          <Field label="First name" value={given} onChangeText={setGiven} error={err.given} autoComplete="given-name" />
          <Field label="Family name" value={family} onChangeText={setFamily} error={err.family} autoComplete="family-name" />
          <Chips label="Sex" value={sex} onChange={setSex} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'unknown', label: 'Prefer not to say' }]} />
          <DateField label="Date of birth (optional)" value={null} onChange={setBirth} error={err.birth} />
          {mode === 'cloud' ? (
            <View>
              <Pressable accessibilityRole="button" onPress={() => router.push('/join')} style={{ minHeight: 48, justifyContent: 'center', marginTop: 8 }}>
                <T v="h3" style={{ color: color.emerald }}>A relative sent me an invite code</T>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => { skipSelf(); router.replace('/orgs/new'); }} style={{ minHeight: 48, justifyContent: 'center' }}>
                <T v="h3" style={{ color: color.emerald }}>{"I'm setting up a page for an organization"}</T>
              </Pressable>
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );
}
