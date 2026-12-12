import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AudioPlayer, Levels } from '../../../components/audio';
import { PeoplePicker } from '../../../components/forms';
import { Banner, Button, Card, Chips, Field, Header, Row, Screen, T } from '../../../components/ui';
import { addLocalMedia } from '../../../lib/media';
import { usePeople, useStore } from '../../../lib/store';
import { fmtDuration, LANGUAGES, mimeForRecording, PROMPTS } from '../../../lib/stories';
import { color, font } from '../../../theme';

const BARS = 36;
const MAX_MS = 60 * 60 * 1000;

/** Records a family member telling a story. The file is kept on the phone first and uploaded later. */
export default function RecordStory() {
  const params = useLocalSearchParams<{ person?: string; prompt?: string }>();
  const people = usePeople();
  const { selfId, saveRecord } = useStore();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 150);
  const [phase, setPhase] = useState<'setup' | 'recording' | 'review'>('setup');
  const [paused, setPaused] = useState(false);
  const [levels, setLevels] = useState<number[]>(() => Array(BARS).fill(0));
  const [uri, setUri] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [speaker, setSpeaker] = useState<string | null>(params.person ?? null);
  const [language, setLanguage] = useState<string>('English');
  const [prompt, setPrompt] = useState<string>(params.prompt ?? '');
  const [title, setTitle] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [showPrompts, setShowPrompts] = useState(false);
  const lastLevel = useRef(0);

  // Feed the level bars from the recorder's metering (decibels, about -60 to 0).
  const metering = state.metering;
  useEffect(() => {
    if (phase !== 'recording' || paused || metering === undefined) return;
    const v = Math.max(0, Math.min(1, (metering + 60) / 60));
    lastLevel.current = v;
    const id = setTimeout(() => setLevels((l) => [...l.slice(1), v]), 0);
    return () => clearTimeout(id);
  }, [metering, phase, paused]);

  useEffect(() => {
    if (phase === 'recording' && state.durationMillis >= MAX_MS) void stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.durationMillis, phase]);

  const start = async () => {
    setErr(null);
    const perm = await AudioModule.requestRecordingPermissionsAsync();
    if (!perm.granted) { setErr('Nexuss needs the microphone to record. Allow it in your phone settings.'); return; }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase('recording'); setPaused(false);
    } catch (e) { setErr(`Could not start recording: ${(e as Error).message}`); }
  };
  const pauseResume = () => { if (paused) { recorder.record(); setPaused(false); } else { recorder.pause(); setPaused(true); } };
  async function stop() {
    const ms = state.durationMillis;
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    setDuration(ms); setUri(recorder.uri); setPhase('review');
    if (!title) setTitle(prompt || (speaker ? `${people.find((p) => p.id === speaker)?.given_name ?? 'A family member'} remembers` : 'A family story'));
  }
  const discard = () => { setUri(null); setPhase('setup'); setLevels(Array(BARS).fill(0)); };

  const save = () => {
    if (!uri) return;
    if (!title.trim()) { setErr('Give the recording a title.'); return; }
    const who = speaker ? [speaker] : selfId ? [selfId] : [];
    const rec = saveRecord({ kind: 'story', title: title.trim(), body: prompt ? `Question: ${prompt}` : '', person_ids: who });
    addLocalMedia({ uri, mime: mimeForRecording(uri), kind: 'audio', durationMs: duration, personIds: who, recordId: rec.id, caption: title.trim(), language });
    router.replace(`/record/${rec.id}`);
  };

  if (phase === 'recording') {
    return (
      <Screen footer={
        <Row style={{ justifyContent: 'center' }} gap={24}>
          <Button title={paused ? 'Resume' : 'Pause'} kind="secondary" icon={paused ? 'mic' : 'pause'} onPress={pauseResume} style={{ flex: 1 }} />
          <Button title="Stop and save" kind="primary" icon="stop" onPress={stop} style={{ flex: 1.3, backgroundColor: color.danger, borderColor: color.danger }} />
        </Row>
      }>
        <View style={{ alignItems: 'center', gap: 16, paddingTop: 40 }}>
          <T v="eyebrow">{paused ? 'Paused' : 'Recording'}</T>
          <Text style={{ fontFamily: font.bold, fontSize: 56, color: color.slate }} accessibilityLiveRegion="polite">{fmtDuration(state.durationMillis)}</Text>
          <Levels levels={levels} active={!paused} />
          {prompt ? <Card style={{ alignSelf: 'stretch' }}><T v="label">Question</T><T v="story" style={{ marginTop: 4 }}>{prompt}</T></Card> : null}
          <T v="caption">Saved on this phone. It uploads when you are online.</T>
        </View>
      </Screen>
    );
  }

  if (phase === 'review' && uri) {
    return (
      <Screen footer={<View style={{ gap: 8 }}><Button title="Save to family archive" onPress={save} /><Button title="Discard and record again" kind="ghost" small onPress={discard} /></View>}>
        <Header title="Listen back" sub={`${fmtDuration(duration)} recorded`} />
        <AudioPlayer uri={uri} />
        <View style={{ height: 16 }} />
        {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}
        <Field label="Title" value={title} onChangeText={setTitle} maxLength={200} />
        <Chips label="Language" value={language} onChange={setLanguage} options={LANGUAGES.map((l) => ({ value: l, label: l }))} />
        <T v="caption">Written transcripts are coming in a later release.</T>
      </Screen>
    );
  }

  return (
    <Screen footer={<Button title="Start recording" icon="mic" onPress={start} />}>
      <Header back="Back" title="Record a story" sub="Sit with an elder and let them talk. Ask one question at a time." />
      {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}
      <T v="label" style={{ marginBottom: 8 }}>Who is speaking?</T>
      <PeoplePicker people={people} selected={speaker ? [speaker] : []} onToggle={(id) => setSpeaker(speaker === id ? null : id)} single />
      <View style={{ height: 14 }} />
      <Chips label="Language" value={language} onChange={setLanguage} options={LANGUAGES.map((l) => ({ value: l, label: l }))} />
      <Field label="Question (optional)" value={prompt} onChangeText={setPrompt} placeholder="Where were you on Independence Day in 1960?" />
      <Pressable accessibilityRole="button" onPress={() => setShowPrompts((s) => !s)} style={{ minHeight: 44, justifyContent: 'center' }}>
        <T v="h3" style={{ color: color.emerald, fontSize: 14 }}>{showPrompts ? 'Hide question ideas' : 'Need a question? See ideas'}</T>
      </Pressable>
      {showPrompts ? PROMPTS.map((g) => (
        <View key={g.theme} style={{ marginBottom: 10 }}>
          <T v="label" style={{ marginBottom: 4 }}>{g.theme}</T>
          {g.questions.map((q) => (
            <Pressable key={q} accessibilityRole="button" onPress={() => { setPrompt(q); setShowPrompts(false); }}
              style={{ minHeight: 44, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: color.line }}>
              <T v="body">{q}</T>
            </Pressable>
          ))}
        </View>
      )) : null}
    </Screen>
  );
}
