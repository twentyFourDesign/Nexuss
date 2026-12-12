import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { EntryCard, LoadState, useLoad } from '../../../components/history';
import { Button, Chips, Empty, Field, Header, Row, Screen, T } from '../../../components/ui';
import { listEntries } from '../../../lib/history';
import { CATEGORIES, categoryLabel, SUBJECTS, subjectLabel } from '../../../lib/subjects';

/** Memorable Dates search: by words, year range, subject and category. */
export default function Browse() {
  const params = useLocalSearchParams<{ category?: string; subject?: string; q?: string }>();
  const [q, setQ] = useState(params.q ?? '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState(params.subject ?? '');
  const [category, setCategory] = useState(params.category ?? '');
  const [applied, setApplied] = useState({ q: params.q ?? '', from: '', to: '' });
  const [showFilters, setShowFilters] = useState(false);
  const yearErr = (v: string) => (v && !/^\d{4}$/.test(v) ? 'Use 4 digits' : null);

  const { data, error, loading } = useLoad(
    () => listEntries({ q: applied.q || undefined, from: applied.from ? +applied.from : undefined, to: applied.to ? +applied.to : undefined, subject: subject || undefined, category: category || undefined }),
    [applied.q, applied.from, applied.to, subject, category],
  );
  const apply = () => { if (!yearErr(from) && !yearErr(to)) setApplied({ q: q.trim(), from, to }); };
  const title = subject ? subjectLabel(subject) : category ? categoryLabel(category) : 'Memorable dates';

  return (
    <Screen>
      <Header back="Back" title={title} sub="Verified dates from Nigeria's history." />
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Independence, Achebe, Kano…" returnKeyType="search" onSubmitEditing={apply} />
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label="From year" value={from} onChangeText={(v) => setFrom(v.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" inputMode="numeric" placeholder="1950" error={yearErr(from)} flex={1} onSubmitEditing={apply} />
        <Field label="To year" value={to} onChangeText={(v) => setTo(v.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" inputMode="numeric" placeholder="1970" error={yearErr(to)} flex={1} onSubmitEditing={apply} />
      </Row>
      <Row style={{ marginBottom: 12 }}>
        <Button title="Search" onPress={apply} small style={{ flex: 1 }} />
        <Button title={showFilters ? 'Hide subjects' : 'Subjects and categories'} kind="secondary" small onPress={() => setShowFilters((s) => !s)} style={{ flex: 1.4 }} />
      </Row>
      {showFilters ? (
        <View>
          <Chips label="Subject" value={subject} onChange={(v) => setSubject(v === subject ? '' : v)} options={SUBJECTS.map((s) => ({ value: s.id, label: s.label }))} />
          <Chips label="Category" value={category} onChange={(v) => setCategory(v === category ? '' : v)} options={CATEGORIES.map((c) => ({ value: c.id, label: c.label }))} />
        </View>
      ) : null}
      <LoadState loading={loading} error={error} empty={!data}>
        {data?.length ? (
          <View>
            <T v="caption" style={{ marginBottom: 8 }}>{data.length} {data.length === 1 ? 'date' : 'dates'}, oldest first</T>
            {data.map((e) => <EntryCard key={e.id} e={e} />)}
          </View>
        ) : data ? <Empty icon="search" title="No dates match" body="Try fewer words, a wider range of years, or another subject." action="Suggest a date" onAction={() => router.push('/history/submit')} /> : null}
      </LoadState>
    </Screen>
  );
}
