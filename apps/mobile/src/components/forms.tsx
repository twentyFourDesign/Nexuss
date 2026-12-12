import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { composeDate, splitDate } from '../lib/dates';
import { fullName, initials } from '../lib/family';
import type { PartialDate, Person } from '../lib/types';
import { color } from '../theme';
import { Avatar, Field, Icon, Row, T } from './ui';

/** Day / month / year inputs where only the year is needed. Reports the partial date, or undefined while invalid. */
export function DateField({ label, value, onChange, error }: { label: string; value: PartialDate | null; onChange: (v: PartialDate | null | undefined) => void; error?: string | null }) {
  const init = splitDate(value);
  const [d, setD] = useState(init.day);
  const [m, setM] = useState(init.month ? String(init.month) : '');
  const [y, setY] = useState(init.year);
  const emit = (dd: string, mm: string, yy: string) => {
    const month = mm.trim() ? Number(mm) : null;
    if (mm.trim() && (!Number.isInteger(month) || month! < 1 || month! > 12)) { onChange(undefined); return; }
    onChange(composeDate(dd, month, yy));
  };
  return (
    <View style={{ marginBottom: 4 }}>
      <T v="label" style={{ marginBottom: 6 }}>{label}</T>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Field label="Day" value={d} placeholder="DD" keyboardType="number-pad" inputMode="numeric" maxLength={2} flex={1}
          onChangeText={(v) => { const x = v.replace(/\D/g, ''); setD(x); emit(x, m, y); }} />
        <Field label="Month" value={m} placeholder="MM" keyboardType="number-pad" inputMode="numeric" maxLength={2} flex={1}
          onChangeText={(v) => { const x = v.replace(/\D/g, ''); setM(x); emit(d, x, y); }} />
        <Field label="Year" value={y} placeholder="YYYY" keyboardType="number-pad" inputMode="numeric" maxLength={4} flex={1.4}
          onChangeText={(v) => { const x = v.replace(/\D/g, ''); setY(x); emit(d, m, x); }} />
      </Row>
      <T v="caption" style={{ marginTop: -6, marginBottom: 12, color: error ? color.danger : color.muted }}>
        {error ?? 'Only the year is needed. Leave the day or month empty if you are not sure.'}
      </T>
    </View>
  );
}

/** Tap-to-select list of people, used to tag people in a record or pick an existing relative. */
export function PeoplePicker({ people, selected, onToggle, single }: { people: Person[]; selected: string[]; onToggle: (id: string) => void; single?: boolean }) {
  const [q, setQ] = useState('');
  const list = people
    .filter((p) => fullName(p).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  return (
    <View>
      {people.length > 6 ? <Field label="Find a person" value={q} onChangeText={setQ} placeholder="Type a name" /> : null}
      <View style={{ gap: 6 }}>
        {list.map((p) => {
          const on = selected.includes(p.id);
          return (
            <Pressable key={p.id} accessibilityRole={single ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }} onPress={() => onToggle(p.id)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1.5, borderColor: on ? color.emerald : color.line, backgroundColor: on ? color.emeraldTint : color.white }}>
              <Avatar label={initials(p)} size={32} tone={p.is_living ? 'emerald' : 'bronze'} />
              <T v="h3" style={{ flex: 1, fontSize: 15 }}>{fullName(p)}</T>
              {on ? <Icon name="check" color={color.emerald} /> : null}
            </Pressable>
          );
        })}
        {!list.length ? <T v="caption">No one matches that name.</T> : null}
      </View>
    </View>
  );
}

export function ConfirmDelete({ label, onConfirm, message = 'This removes it for everyone in your family circle. You cannot undo it.' }: { label: string; onConfirm: () => void; message?: string }) {
  const [ask, setAsk] = useState(false);
  if (!ask) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setAsk(true)} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'center' }}>
        <T v="h3" style={{ color: color.danger, fontSize: 14 }}>{label}</T>
      </Pressable>
    );
  }
  return (
    <View style={{ borderWidth: 1, borderColor: color.danger, borderRadius: 10, padding: 12, gap: 10 }}>
      <T v="body">{message}</T>
      <Row gap={10}>
        <Pressable accessibilityRole="button" onPress={() => setAsk(false)} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <T v="h3" style={{ color: color.emerald }}>Keep it</T>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onConfirm} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: color.danger, borderRadius: 8 }}>
          <T v="h3" style={{ color: color.white }}>{label}</T>
        </Pressable>
      </Row>
    </View>
  );
}
