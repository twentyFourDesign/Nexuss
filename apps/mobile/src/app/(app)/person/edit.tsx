import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { ConfirmDelete, DateField, PeoplePicker } from '../../../components/forms';
import { Banner, Button, Chips, Field, Header, Screen, T, Toggle } from '../../../components/ui';
import { fullName } from '../../../lib/family';
import { linkProblem, linksFor, relationBlocked, RELATION_LABEL, singlePartner, type Relation } from '../../../lib/relate';
import { canAddPerson } from '../../../lib/shop';
import { usePeople, useRels, useStore } from '../../../lib/store';
import type { PartialDate, Sex } from '../../../lib/types';

/**
 * Adds or edits a person. With ?relation=parent|child|spouse|sibling&of=<id> it also links them to `of`,
 * either as a new person or as someone already in the tree.
 */
export default function EditPerson() {
  const { id, relation, of } = useLocalSearchParams<{ id?: string; relation?: Relation; of?: string }>();
  const { people: byId, savePerson, deletePerson, link, selfId } = useStore();
  const people = usePeople();
  const rels = useRels();
  const existing = id ? byId[id] : undefined;
  const anchor = of ? byId[of] : undefined;
  const anchorName = anchor ? anchor.given_name || fullName(anchor) : '';

  const [given, setGiven] = useState(existing?.given_name ?? '');
  const [family, setFamily] = useState(existing?.family_name ?? (relation === 'child' || relation === 'sibling' ? anchor?.family_name ?? '' : ''));
  const [other, setOther] = useState(existing?.other_names ?? '');
  const [sex, setSex] = useState<Sex>(existing?.sex ?? 'unknown');
  const [birth, setBirth] = useState<PartialDate | null | undefined>(existing?.birth_date ?? null);
  const [birthPlace, setBirthPlace] = useState(existing?.birth_place ?? '');
  const [living, setLiving] = useState(existing?.is_living ?? true);
  const [death, setDeath] = useState<PartialDate | null | undefined>(existing?.death_date ?? null);
  const [deathPlace, setDeathPlace] = useState(existing?.death_place ?? '');
  const [bio, setBio] = useState(existing?.bio ?? '');
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [picked, setPicked] = useState<string | null>(null);
  const partner = anchor && relation === 'child' ? singlePartner(anchor.id, rels) : null;
  const [withPartner, setWithPartner] = useState(true);
  const [err, setErr] = useState<Record<string, string>>({});

  const blocked = relation && anchor ? relationBlocked(relation, anchor.id, rels, anchorName) : null;
  const candidates = useMemo(() => people.filter((p) => p.id !== of), [people, of]);
  const coParent = partner && withPartner ? partner : null;

  const done = (pid: string) => router.replace(`/person/${pid}`);

  const save = () => {
    if (relation && anchor && mode === 'existing') {
      if (!picked) { setErr({ pick: 'Choose who to link.' }); return; }
      const problem = linkProblem(relation, anchor.id, picked, rels, coParent);
      if (problem) { setErr({ pick: problem }); return; }
      for (const l of linksFor(relation, anchor.id, picked, rels, coParent)) link(l.kind, l.a, l.b);
      return done(anchor.id);
    }
    if (!existing) {
      const lim = canAddPerson();
      if (!lim.ok) { setErr({ limit: `The free plan holds ${lim.limit} people. Upgrade to Plus to add more.` }); return; }
    }
    const e: Record<string, string> = {};
    if (!given.trim() && !family.trim()) e.given = 'Enter at least a first name or a family name.';
    if (birth === undefined) e.birth = 'Check the birth date: the year needs 4 digits and the day must exist in that month.';
    if (!living && death === undefined) e.death = 'Check the date of death.';
    if (birth && !living && death && death < birth) e.death = 'The date of death is before the date of birth.';
    setErr(e);
    if (Object.keys(e).length) return;
    const p = savePerson({
      id: existing?.id, given_name: given.trim(), family_name: family.trim(), other_names: other.trim() || null, sex,
      birth_date: birth ?? null, birth_place: birthPlace.trim() || null, is_living: living,
      death_date: living ? null : death ?? null, death_place: living ? null : deathPlace.trim() || null, bio: bio.trim() || null,
    });
    if (relation && anchor) for (const l of linksFor(relation, anchor.id, p.id, rels, coParent)) link(l.kind, l.a, l.b);
    done(p.id);
  };

  const title = existing ? `Edit ${fullName(existing)}` : relation && anchor ? `Add ${anchorName}'s ${RELATION_LABEL[relation].toLowerCase()}` : 'Add a person';

  if (blocked) {
    return (
      <Screen footer={<Button title={`Back to ${anchorName}`} onPress={() => router.back()} />}>
        <Header back="Back" title={title} />
        <Banner icon="lock"><T v="body">{blocked}</T></Banner>
      </Screen>
    );
  }

  return (
    <Screen footer={<Button title={mode === 'existing' ? 'Link' : 'Save'} onPress={save} />}>
      <Header back="Back" title={title} />
      {relation && anchor ? (
        <Chips value={mode} onChange={(v) => { setMode(v); setErr({}); }} options={[{ value: 'new', label: 'Someone new' }, { value: 'existing', label: 'Already in the tree' }]} />
      ) : null}
      {partner ? (
        <Toggle label={`Also ${fullName(byId[partner])}'s child`} sub={`${anchorName}'s partner`} value={withPartner} onChange={setWithPartner} />
      ) : null}
      <View style={{ height: 12 }} />
      {err.limit ? <Banner tone="red"><T v="body">{err.limit}</T><Button title="See plans" small onPress={() => router.push('/store/plans')} style={{ marginTop: 8, alignSelf: 'flex-start', paddingHorizontal: 14 }} /></Banner> : null}

      {mode === 'existing' ? (
        <View>
          {err.pick ? <Banner tone="red"><T v="body">{err.pick}</T></Banner> : null}
          <PeoplePicker people={candidates} selected={picked ? [picked] : []} onToggle={(pid) => { setPicked(pid === picked ? null : pid); setErr({}); }} single />
        </View>
      ) : (
        <View>
          <Field label="First name" value={given} onChangeText={setGiven} error={err.given} autoCapitalize="words" />
          <Field label="Family name" value={family} onChangeText={setFamily} autoCapitalize="words" />
          <Field label="Other names (optional)" value={other} onChangeText={setOther} placeholder="Middle names, maiden name, praise names" />
          <Chips label="Sex" value={sex} onChange={setSex} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }, { value: 'unknown', label: 'Not known' }]} />
          <DateField label="Birth" value={existing?.birth_date ?? null} onChange={setBirth} error={err.birth} />
          <Field label="Place of birth" value={birthPlace} onChangeText={setBirthPlace} placeholder="Town or city" />
          <Toggle label="Living" sub="Names of living people are never shown publicly" value={living} onChange={setLiving} />
          {!living ? (
            <View style={{ marginTop: 12 }}>
              <DateField label="Death" value={existing?.death_date ?? null} onChange={setDeath} error={err.death} />
              <Field label="Place of death" value={deathPlace} onChangeText={setDeathPlace} />
            </View>
          ) : <View style={{ height: 12 }} />}
          <Field label="About them (optional)" value={bio} onChangeText={setBio} multiline placeholder="Work, character, what the family remembers" maxLength={5000} />
          {existing && existing.id !== selfId ? (
            <ConfirmDelete label="Remove from tree" onConfirm={() => { deletePerson(existing.id); router.replace('/tree'); }} />
          ) : null}
        </View>
      )}
    </Screen>
  );
}
