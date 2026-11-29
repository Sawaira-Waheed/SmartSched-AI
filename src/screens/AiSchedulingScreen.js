import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/theme';
import { getAccess, inScope, ROLE } from '../utils/permissions';
import {
  fetchCourses,
  fetchSections,
  fetchSessionCourses,
  fetchFaculty,
  fetchDepartments,
  fetchSuggestedSlots,
  saveTimetableEntry,
} from '../lib/data';
import { Chip, StatsRow, StatTile, ScopeBanner, EmptyCard } from '../components/ui';

const REQUIRED_OPTIONS = [1, 2, 3, 4, 5];

// The best slot on each day, then the strongest three overall
const bestPerDay = (slots) => {
  const byDay = {};
  slots.forEach((sl) => {
    if (!byDay[sl.day] || sl.score > byDay[sl.day].score) byDay[sl.day] = sl;
  });
  return Object.values(byDay)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((sl) => ({ ...sl, key: `${sl.day}-${sl.start}-${sl.roomId}` }));
};

const AiSchedulingScreen = ({ route }) => {
  const { c, shadow } = useTheme();
  const s = useMemo(() => makeStyles(c, shadow), [c, shadow]);
  const access = getAccess(route?.params);
  const isFaculty = access.role === ROLE.FACULTY;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [courses, setCourses] = useState([]);
  const [sections, setSections] = useState([]);
  const [offered, setOffered] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [sectionId, setSectionId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [required, setRequired] = useState(1);

  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [adding, setAdding] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [co, se, of, fa, de] = await Promise.all([
        fetchCourses(),
        fetchSections(),
        fetchSessionCourses(),
        fetchFaculty(),
        fetchDepartments(),
      ]);
      setCourses(co);
      setSections(se);
      setOffered(of);
      setFaculty(fa);
      setDepartments(de);
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isFaculty) load();
    else setLoading(false);
  }, []);

  const scopedSessions = sections.filter((sec) => inScope(access, sec));
  const session = sections.find((sec) => sec.id === sectionId);
  const course = courses.find((co) => co.id === courseId);
  const teacher = faculty.find((f) => f.id === facultyId);

  // Courses the chosen session offers, limited to the user's department
  const offeredHere = new Set(offered.filter((o) => o.section_id === sectionId).map((o) => o.course_id));
  const courseChoices = sectionId
    ? courses.filter((co) => inScope(access, co) && offeredHere.has(co.id))
    : [];

  const facultyChoices = faculty.filter(
    (f) => inScope(access, f) && (!course || f.departmentId === course.departmentId),
  );
  const deptName = (id) => departments.find((d) => d.id === id)?.name || '';

  // Changing the session clears the course if that session doesn't offer it
  const pickSession = (id) => {
    const keep = offered.some((o) => o.section_id === id && o.course_id === courseId);
    setSectionId(id);
    if (!keep) setCourseId('');
    setResult(null);
  };

  const pickCourse = (id) => {
    setCourseId(id);
    setFacultyId('');
    setResult(null);
  };

  const pickFaculty = (id) => {
    setFacultyId(id);
    setResult(null);
  };

  const analyze = async () => {
    if (!sectionId || !courseId || !facultyId) {
      Alert.alert('Choose first', 'Pick a session, a course and a faculty member.');
      return;
    }
    setAnalyzing(true);
    setResult(null);
    try {
      const slots = await fetchSuggestedSlots({ courseId, sectionId, facultyId });
      setResult({ slots: bestPerDay(slots), freeCount: slots.length });
    } catch (e) {
      setResult({ error: e.message });
    } finally {
      setAnalyzing(false);
    }
  };

  const addSlot = async (slot) => {
    if (!access.canEdit || adding || !course) return;
    setAdding(slot.key);
    try {
      await saveTimetableEntry({
        courseId,
        sectionId,
        facultyId,
        roomId: slot.roomId,
        day: slot.day,
        start: slot.start,
        durationMins: course.durationMins,
      });
      Alert.alert(
        'Added as draft',
        `${course.name} on ${slot.day} at ${slot.start} in ${slot.roomName}. Submit it for approval from Timetable.`,
      );
      await analyze();
    } catch (e) {
      // The database reports the reason, such as a clash or a wrong room
      Alert.alert('Could not add', e.message);
    } finally {
      setAdding('');
    }
  };

  if (isFaculty) {
    return (
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={s.title}>AI Scheduling</Text>
        <Text style={s.subtitle}>Find the best free slots for a class</Text>
        <View style={{ height: 16 }} />
        <EmptyCard text="AI Scheduling is available to the HOD and Registrar." />
      </ScrollView>
    );
  }

  if (loading && courses.length === 0) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={c.primary} />
        <Text style={s.loadingText}>Loading scheduling data…</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>AI Scheduling</Text>
      <Text style={s.subtitle}>Best free slots, checked against the whole university</Text>

      {loadError ? (
        <Pressable style={s.errorBox} onPress={load}>
          <Text style={s.errorTitle}>Could not load scheduling data</Text>
          <Text style={s.errorText}>{loadError}</Text>
          <Text style={s.retry}>Tap to try again</Text>
        </Pressable>
      ) : null}

      <View style={{ height: 16 }} />

      <ScopeBanner
        title={access.canChooseDept ? '' : deptName(access.departmentId)}
        text="Pick a session first. Only the courses that session takes are listed."
      />

      <Text style={s.sectionLabel}>SESSION</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
        {scopedSessions.map((sec) => (
          <Chip
            key={sec.id}
            label={sec.name}
            sub={sec.sessionYear ? `${sec.sessionYear} · ${sec.studentCount} students` : `${sec.studentCount} students`}
            active={sectionId === sec.id}
            onPress={() => pickSession(sec.id)}
          />
        ))}
      </ScrollView>

      <Text style={s.sectionLabel}>COURSE</Text>
      {!sectionId ? (
        <Text style={s.hint}>Choose a session to see its courses.</Text>
      ) : courseChoices.length === 0 ? (
        <Text style={s.hint}>This session has no courses yet. Add them in Sessions.</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
          {courseChoices.map((co) => (
            <Chip key={co.id} label={co.code} sub={co.name} active={courseId === co.id} onPress={() => pickCourse(co.id)} />
          ))}
        </ScrollView>
      )}

      <Text style={s.sectionLabel}>FACULTY</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
        {facultyChoices.map((f) => (
          <Chip key={f.id} label={f.name} sub={deptName(f.departmentId)} active={facultyId === f.id} onPress={() => pickFaculty(f.id)} />
        ))}
      </ScrollView>

      <Text style={s.sectionLabel}>CLASSES PER WEEK</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
        {REQUIRED_OPTIONS.map((n) => (
          <Chip key={n} label={String(n)} active={required === n} onPress={() => setRequired(n)} />
        ))}
      </ScrollView>

      <Pressable
        disabled={analyzing}
        style={({ pressed }) => [s.runBtn, pressed && s.pressed, analyzing && s.busy]}
        onPress={analyze}
      >
        {analyzing ? <ActivityIndicator color={c.white} /> : <Text style={s.runText}>Analyze schedule →</Text>}
      </Pressable>

      {result?.error ? (
        <View style={s.errorBox}>
          <Text style={s.errorTitle}>Could not analyze</Text>
          <Text style={s.errorText}>{result.error}</Text>
        </View>
      ) : null}

      {result && !result.error ? (
        <>
          <Text style={s.sectionLabel}>RESULT</Text>
          <StatsRow>
            <StatTile value={result.freeCount} label="Free options" color={c.mint} />
            <StatTile value={result.slots.length} label="Suggested" color={c.primary} />
          </StatsRow>

          {result.slots.length === 0 ? (
            <EmptyCard text="No slot fits right now. Check the teacher's weekly hours, the room type and size, or try another session or teacher." />
          ) : (
            result.slots.map((slot, i) => (
              <View key={slot.key} style={s.slotCard}>
                <View style={s.slotTop}>
                  <View style={[s.rankPill, { backgroundColor: i === 0 ? c.mintSoft : c.surfaceAlt }]}>
                    <Text style={[s.rankText, { color: i === 0 ? c.mint : c.muted }]}>
                      {i === 0 ? 'BEST MATCH' : `OPTION ${i + 1}`}
                    </Text>
                  </View>
                  <Text style={s.slotTime}>
                    {slot.day} · {slot.start}
                  </Text>
                </View>

                <Text style={s.slotRoom}>{slot.roomName}</Text>

                <View style={s.scoreRow}>
                  <View style={s.scoreTrack}>
                    <View style={[s.scoreFill, { width: `${slot.score}%`, backgroundColor: c.primary }]} />
                  </View>
                  <Text style={s.scoreText}>{slot.score}% fit</Text>
                </View>

                <View style={s.reasons}>
                  <Text style={s.reason}>✓ No teacher, session or room clash in any department</Text>
                  <Text style={s.reason}>✓ Room type and size fit this session</Text>
                  <Text style={s.reason}>✓ Teacher stays within weekly hours</Text>
                </View>

                {access.canEdit ? (
                  <Pressable
                    disabled={!!adding}
                    style={({ pressed }) => [s.addBtn, pressed && s.pressed, adding === slot.key && s.busy]}
                    onPress={() => addSlot(slot)}
                  >
                    <Text style={s.addText}>{adding === slot.key ? 'Adding…' : 'Add as draft'}</Text>
                  </Pressable>
                ) : null}
              </View>
            ))
          )}

          {result.slots.length > 0 && result.slots.length < required ? (
            <View style={s.warnBox}>
              <Text style={s.warnText}>
                Only {result.slots.length} free day{result.slots.length > 1 ? 's' : ''} found, but you need {required}. Free
                up time, or change the room type.
              </Text>
            </View>
          ) : null}
        </>
      ) : null}

      <View style={s.engineBox}>
        <Text style={s.engineTitle}>How it works</Text>
        <Text style={s.engineText}>
          The database checks every rule before it suggests a slot: no clashes for the teacher, session or room, the room
          type and size, and the teacher's weekly hours. The ranking prefers lighter days for the teacher and spreads the
          session's classes across the week. Adding a slot saves it as a draft, and the same rules are checked again on
          save.
        </Text>
      </View>
    </ScrollView>
  );
};

export default AiSchedulingScreen;

const makeStyles = (c, shadow) =>
  StyleSheet.create({
    scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
    loadingText: { fontSize: 12, color: c.muted, marginTop: 10 },
    pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
    busy: { opacity: 0.6 },
    title: { fontSize: 26, fontWeight: '800', color: c.text },
    subtitle: { fontSize: 12, color: c.muted, marginTop: 3 },

    errorBox: { backgroundColor: c.redSoft, borderRadius: 18, padding: 14, marginTop: 14 },
    errorTitle: { fontSize: 13, fontWeight: '800', color: c.red },
    errorText: { fontSize: 11, color: c.red, marginTop: 4, lineHeight: 16 },
    retry: { fontSize: 11, fontWeight: '800', color: c.primary, marginTop: 8 },

    sectionLabel: { fontSize: 11, fontWeight: '800', color: c.muted, letterSpacing: 1.2, marginTop: 12, marginBottom: 8 },
    hint: { fontSize: 11, color: c.amber, marginBottom: 8, lineHeight: 16 },
    filterRow: { paddingBottom: 4 },

    runBtn: {
      backgroundColor: c.primary,
      borderRadius: 18,
      paddingVertical: 16,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 54,
      marginTop: 18,
      ...shadow,
    },
    runText: { color: c.white, fontSize: 15, fontWeight: '800' },

    slotCard: { backgroundColor: c.surface, borderRadius: 22, padding: 16, marginTop: 12, ...shadow },
    slotTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    rankPill: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
    rankText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
    slotTime: { fontSize: 13, fontWeight: '800', color: c.text },
    slotRoom: { fontSize: 12, color: c.muted, marginTop: 8 },

    scoreRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
    scoreTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: c.surfaceAlt, overflow: 'hidden' },
    scoreFill: { height: '100%', borderRadius: 4 },
    scoreText: { fontSize: 11, fontWeight: '800', color: c.primary, marginLeft: 10 },

    reasons: { marginTop: 12 },
    reason: { fontSize: 12, color: c.text, lineHeight: 19 },

    addBtn: { backgroundColor: c.primary, borderRadius: 14, paddingVertical: 12, alignItems: 'center', marginTop: 12 },
    addText: { color: c.white, fontSize: 13, fontWeight: '800' },

    warnBox: { backgroundColor: c.amberSoft, borderRadius: 16, padding: 14, marginTop: 6 },
    warnText: { fontSize: 12, color: c.text, lineHeight: 18 },

    engineBox: { backgroundColor: c.skySoft, borderRadius: 18, padding: 16, marginTop: 18 },
    engineTitle: { fontSize: 13, fontWeight: '800', color: c.sky, marginBottom: 6 },
    engineText: { fontSize: 11, color: c.text, lineHeight: 17 },
  });