import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { DateField } from '../components/forms';
import { Button, Chips, Field, Header, Screen } from '../components/ui';
import { useStore } from '../lib/store';
import type { PartialDate, Sex } from '../lib/types';

/** First sign-in: the user adds themselves, so the tree has somewhere to start. */
export default function Setup() {
  const { mode, treeId, selfId, userId, savePerson, setSelf } = useStore();
  const [given, setGiven] = useState('');
  const [family, setFamily] = useState('');
  const [sex, setSex] = useState<Sex>('unknown');
  const [birth, setBirth] = useState<PartialDate | null | undefined>(null);
  const [err, setErr] = useState<Record<string, string>>({});

  if (!mode || !treeId) return <Redirect href="/start" />;
  if (selfId) return <Redirect href="/" />;

  const save = () => {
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

  return (
    <Screen maxWidth={560} footer={<Button title="Start my tree" onPress={save} />}>
      <Header title="Welcome to Nexuss" sub="Start your tree with yourself. You can add parents and grandparents next." />
      <Field label="First name" value={given} onChangeText={setGiven} error={err.given} autoComplete="given-name" />
      <Field label="Family name" value={family} onChangeText={setFamily} error={err.family} autoComplete="family-name" />
      <Chips label="Sex" value={sex} onChange={setSex} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'unknown', label: 'Prefer not to say' }]} />
      <DateField label="Date of birth (optional)" value={null} onChange={setBirth} error={err.birth} />
    </Screen>
  );
}
