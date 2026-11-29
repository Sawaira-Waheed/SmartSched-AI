import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useTheme } from '../theme/theme';
import { fetchDashboardSuggestions, saveTimetableEntry } from '../lib/data';

const addMinutes = (start, mins) => {
  const [h, m] = start.split(':').map(Number);
  const t = h * 60 + m + mins;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

const keyOf = (it) => `${it.out_section_id}-${it.out_course_id}-${it.out_day}-${it.out_start_time}-${it.out_room_id}`;

const AiSuggestionsCard = ({ isRegistrar, departmentId, onChanged }) => {
  const { c, shadow } = useTheme();
  const s = useMemo(() => makeStyles(c, shadow), [c, shadow]);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await fetchDashboardSuggestions(isRegistrar ? null : departmentId));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [isRegistrar, departmentId]);

  const accept = async (it) => {
    const k = keyOf(it);
    setBusy(k);
    const start = it.out_start_time.slice(0, 5);
    try {
      await saveTimetableEntry({
        courseId: it.out_course_id,
        sectionId: it.out_section_id,
        facultyId: it.out_faculty_id,
        roomId: it.out_room_id,
        day: it.out_day,
        start,
        durationMins: it.out_duration_mins,
      });
      Alert.alert('Added as draft', `${it.out_course_code} on ${it.out_day} at ${start}. Submit it from Timetable.`);
      onChanged?.();
      await load();
    } catch (e) {
      // The database reports the reason, such as a clash or a wrong room
      Alert.alert('Could not add', e.message);
    } finally {
      setBusy('');
    }
  };

  const skip = (it) => setItems((prev) => prev.filter((x) => keyOf(x) !== keyOf(it)));

  return (
    <View style={s.wrap}>
      <View style={s.head}>
        <View style={s.spark}>
          <Text style={s.sparkText}>✦</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>AI suggestions</Text>
          <Text style={s.sub}>Free slots checked against every class in the university</Text>
        </View>
        <Pressable onPress={load} hitSlop={10}>
          <Text style={s.refresh}>Refresh</Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator color={c.primary} style={{ paddingVertical: 18 }} />
      ) : error ? (
        <Text style={s.error}>{error}</Text>
      ) : items.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyTitle}>Nothing to suggest right now</Text>
          <Text style={s.emptyText}>
            Every course in your sessions already has a class, or no free slot fits yet.
          </Text>
        </View>
      ) : (
        items.map((it, i) => {
          const k = keyOf(it);
          const start = it.out_start_time.slice(0, 5);
          const end = addMinutes(start, it.out_duration_mins);
          return (
            <View key={k} style={s.item}>
              <View style={s.itemTop}>
                <View style={s.rank}>
                  <Text style={s.rankText}>{i === 0 ? 'BEST MATCH' : `OPTION ${i + 1}`}</Text>
                </View>
                <Text style={s.score}>{it.out_score}% fit</Text>
              </View>
              <Text style={s.course} numberOfLines={1}>
                {it.out_course_code} · {it.out_course_name}
              </Text>
              <Text style={s.meta} numberOfLines={1}>
                {it.out_session_name} · {it.out_faculty_name}
              </Text>
              <Text style={s.when}>
                {it.out_day} · {start}–{end} · {it.out_room_name}
              </Text>
              <View style={s.btnRow}>
                <Pressable
                  disabled={!!busy}
                  onPress={() => skip(it)}
                  style={[s.btn, { backgroundColor: c.surface }]}
                >
                  <Text style={[s.btnText, { color: c.muted }]}>Skip</Text>
                </Pressable>
                <Pressable
                  disabled={!!busy}
                  onPress={() => accept(it)}
                  style={[s.btn, { backgroundColor: c.primary }, !!busy && s.dim]}
                >
                  <Text style={[s.btnText, { color: c.white }]}>
                    {busy === k ? 'Adding…' : 'Add as draft'}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
    </View>
  );
};

export default AiSuggestionsCard;

const makeStyles = (c, shadow) =>
  StyleSheet.create({
    wrap: {
      backgroundColor: c.surface,
      borderRadius: 24,
      padding: 18,
      marginHorizontal: 20,
      marginTop: 14,
      borderLeftWidth: 4,
      borderLeftColor: c.primary,
      ...shadow,
    },
    head: { flexDirection: 'row', alignItems: 'center' },
    spark: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: c.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    sparkText: { fontSize: 16, fontWeight: '800', color: c.primary },
    title: { fontSize: 15, fontWeight: '800', color: c.text },
    sub: { fontSize: 11, color: c.muted, marginTop: 2, lineHeight: 15 },
    refresh: { fontSize: 12, fontWeight: '800', color: c.primary, marginLeft: 8 },

    error: { fontSize: 12, color: c.red, marginTop: 14 },
    empty: { alignItems: 'center', paddingVertical: 16 },
    emptyTitle: { fontSize: 13, fontWeight: '800', color: c.text },
    emptyText: { fontSize: 11, color: c.muted, textAlign: 'center', marginTop: 4, lineHeight: 16 },

    item: { backgroundColor: c.surfaceAlt, borderRadius: 18, padding: 14, marginTop: 12 },
    itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    rank: { backgroundColor: c.primarySoft, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
    rankText: { fontSize: 9, fontWeight: '800', color: c.primary, letterSpacing: 0.8 },
    score: { fontSize: 11, fontWeight: '800', color: c.primary },
    course: { fontSize: 14, fontWeight: '800', color: c.text, marginTop: 10 },
    meta: { fontSize: 11, color: c.muted, marginTop: 3 },
    when: { fontSize: 12, fontWeight: '800', color: c.text, marginTop: 8 },

    btnRow: { flexDirection: 'row', marginHorizontal: -4, marginTop: 12 },
    btn: { flex: 1, borderRadius: 14, paddingVertical: 11, alignItems: 'center', marginHorizontal: 4 },
    btnText: { fontSize: 13, fontWeight: '800' },
    dim: { opacity: 0.6 },
  });