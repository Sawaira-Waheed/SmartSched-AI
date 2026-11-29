import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/theme';
import { getAccess, inScope, ROLE } from '../utils/permissions';
import {
  fetchSections,
  fetchDepartments,
  fetchCourses,
  fetchSessionCourses,
  fetchTimetable,
  saveSection,
  deleteSection,
  setSessionCourse,
} from '../lib/data';
import { Chip, StatsRow, StatTile, EmptyCard } from '../components/ui';

// Session years to choose from: 2020 to 2030, newest first
const YEARS = Array.from({ length: 11 }, (_, i) => 2020 + i).reverse();
const EMPTY_FORM = { name: '', sessionYear: '', studentCount: '', departmentId: '' };

const SectionsScreen = ({ route }) => {
  const { c, shadow } = useTheme();
  const s = useMemo(() => makeStyles(c, shadow), [c, shadow]);
  const access = getAccess(route?.params);
  const isRegistrar = access.role === ROLE.REGISTRAR;
  const canEdit = access.canEdit;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sessions, setSessions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [offered, setOffered] = useState([]);
  const [timetable, setTimetable] = useState([]);

  const [deptFilter, setDeptFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [editingId, setEditingId] = useState(null); // null, 'new', or a session id
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [busyCourse, setBusyCourse] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [se, de, co, of, tt] = await Promise.all([
        fetchSections(),
        fetchDepartments(),
        fetchCourses(),
        fetchSessionCourses(),
        fetchTimetable(),
      ]);
      setSessions(se);
      setDepartments(de);
      setCourses(co);
      setOffered(of);
      setTimetable(tt);
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const deptName = (id) => departments.find((d) => d.id === id)?.name || 'Unassigned';
  const offeredSet = new Set(offered.map((o) => `${o.section_id}|${o.course_id}`));
  const courseCount = (sessionId) => offered.filter((o) => o.section_id === sessionId).length;
  const classCount = (sessionId) => timetable.filter((t) => t.sectionId === sessionId).length;

  const scoped = sessions.filter((sec) => inScope(access, sec));
  const shown = scoped
    .filter((sec) => !access.canChooseDept || deptFilter === 'all' || sec.departmentId === deptFilter)
    .sort((a, b) => (b.sessionYear || 0) - (a.sessionYear || 0) || a.name.localeCompare(b.name));
  const selected = scoped.find((sec) => sec.id === selectedId);
  const totalStudents = shown.reduce((sum, sec) => sum + sec.studentCount, 0);
  const totalOffered = shown.reduce((sum, sec) => sum + courseCount(sec.id), 0);

  // ----- form -----
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
  const students = Number(form.studentCount);

  const errors = {
    name: !form.name.trim()
      ? 'Session name is required'
      : sessions.some((x) => x.name.toLowerCase() === form.name.trim().toLowerCase() && x.id !== editingId)
        ? 'This session name already exists'
        : '',
    sessionYear: !form.sessionYear ? 'Choose the session year' : '',
    studentCount: !students || students < 1 || students > 300 ? 'Enter students between 1 and 300' : '',
    departmentId: !form.departmentId
      ? 'Choose a department'
      : !access.canChooseDept && form.departmentId !== access.departmentId
        ? 'You can only manage your own department'
        : '',
  };
  const invalid = Object.values(errors).some(Boolean);
  const shownError = (key) => (submitted ? errors[key] : '');

  const openNew = () => {
    setForm({ ...EMPTY_FORM, departmentId: access.canChooseDept ? '' : access.departmentId });
    setSubmitted(false);
    setFormError('');
    setEditingId('new');
  };

  const openEdit = (sec) => {
    setForm({
      name: sec.name,
      sessionYear: String(sec.sessionYear || ''),
      studentCount: String(sec.studentCount),
      departmentId: sec.departmentId,
    });
    setSubmitted(false);
    setFormError('');
    setEditingId(sec.id);
  };

  const cancelForm = () => {
    setEditingId(null);
    setFormError('');
  };

  const saveForm = async () => {
    setSubmitted(true);
    setFormError('');
    if (invalid || saving) return;

    setSaving(true);
    try {
      await saveSection({
        id: editingId === 'new' ? null : editingId,
        name: form.name.trim(),
        sessionYear: Number(form.sessionYear),
        studentCount: students,
        departmentId: form.departmentId,
      });
      setEditingId(null);
      setSubmitted(false);
      await load();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  };

  // ----- courses and delete -----
  const toggleCourse = async (session, course) => {
    const on = offeredSet.has(`${session.id}|${course.id}`);
    setBusyCourse(course.id);
    try {
      await setSessionCourse({ sectionId: session.id, courseId: course.id, offered: !on });
      setOffered(await fetchSessionCourses());
    } catch (e) {
      Alert.alert('Could not update', e.message);
    } finally {
      setBusyCourse('');
    }
  };

  const confirmDelete = (session) => {
    const used = classCount(session.id);
    if (used > 0) {
      Alert.alert('Cannot delete yet', `${session.name} has ${used} timetable class(es). Remove them first.`);
      return;
    }
    Alert.alert('Delete session', `Remove ${session.name} and its course list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSection(session.id);
            setSelectedId(null);
            await load();
          } catch (e) {
            Alert.alert('Could not delete', e.message);
          }
        },
      },
    ]);
  };

  if (loading && sessions.length === 0) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={c.primary} />
        <Text style={s.loadingText}>Loading sessions…</Text>
      </View>
    );
  }

  // ----- add / edit form -----
  if (editingId) {
    return (
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Pressable onPress={cancelForm} style={s.backRow}>
          <Text style={s.backText}>← Cancel</Text>
        </Pressable>

        <Text style={s.title}>{editingId === 'new' ? 'New session' : 'Edit session'}</Text>
        <Text style={s.subtitle}>A batch of students, for example CS 2024</Text>

        <Field s={s} label="Session name" error={shownError('name')}>
          <TextInput
            style={[s.input, shownError('name') && s.inputError]}
            placeholder="e.g. CS-2024"
            placeholderTextColor={c.muted}
            autoCapitalize="characters"
            value={form.name}
            onChangeText={set('name')}
          />
        </Field>

        <Field s={s} label="Session year" error={shownError('sessionYear')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
            {YEARS.map((y) => (
              <Chip key={y} label={String(y)} active={Number(form.sessionYear) === y} onPress={() => set('sessionYear')(String(y))} />
            ))}
          </ScrollView>
        </Field>

        <Field s={s} label="Number of students" error={shownError('studentCount')}>
          <TextInput
            style={[s.input, shownError('studentCount') && s.inputError]}
            placeholder="e.g. 40"
            placeholderTextColor={c.muted}
            keyboardType="number-pad"
            value={form.studentCount}
            onChangeText={set('studentCount')}
          />
        </Field>

        <Field s={s} label="Department" error={shownError('departmentId')}>
          {access.canChooseDept ? (
            <View style={s.chipWrap}>
              {departments.map((d) => (
                <Chip key={d.id} label={d.name} active={form.departmentId === d.id} onPress={() => set('departmentId')(d.id)} />
              ))}
            </View>
          ) : (
            <View style={s.lockedBox}>
              <Text style={s.lockedText}>{deptName(access.departmentId)}</Text>
              <Text style={s.lockedHint}>Your department</Text>
            </View>
          )}
        </Field>

        {formError ? (
          <View style={s.serverBox}>
            <Text style={s.serverText}>{formError}</Text>
          </View>
        ) : null}

        <Pressable
          disabled={saving}
          style={({ pressed }) => [s.primaryBtn, pressed && s.pressed, saving && s.busy]}
          onPress={saveForm}
        >
          {saving ? <ActivityIndicator color={c.white} /> : <Text style={s.primaryBtnText}>Save session</Text>}
        </Pressable>
        <Pressable style={s.secondaryBtn} onPress={cancelForm}>
          <Text style={s.secondaryBtnText}>Cancel</Text>
        </Pressable>
      </ScrollView>
    );
  }

  // ----- session detail with its own course list -----
  if (selected) {
    const deptCourses = courses.filter((co) => co.departmentId === selected.departmentId);
    const visibleCourses = canEdit
      ? deptCourses
      : deptCourses.filter((co) => offeredSet.has(`${selected.id}|${co.id}`));
    const offeredHere = courseCount(selected.id);

    return (
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => setSelectedId(null)} style={s.backRow}>
          <Text style={s.backText}>← All sessions</Text>
        </Pressable>

        <View style={s.hero}>
          <View style={s.yearPill}>
            <Text style={s.yearPillText}>SESSION {selected.sessionYear}</Text>
          </View>
          <Text style={s.heroName}>{selected.name}</Text>
          <Text style={s.heroMeta}>{deptName(selected.departmentId)}</Text>
          <View style={s.heroStats}>
            <HeroStat s={s} value={selected.studentCount} label="Students" />
            <HeroStat s={s} value={offeredHere} label="Courses" />
            <HeroStat s={s} value={classCount(selected.id)} label="Classes" />
          </View>
        </View>

        <Text style={s.sectionLabel}>COURSES IN THIS SESSION</Text>
        <Text style={s.sectionHint}>
          {canEdit
            ? 'Tap a course to add or remove it for this session only. Other sessions are not affected.'
            : 'Courses offered in this session.'}
        </Text>

        {deptCourses.length === 0 && canEdit ? (
          <EmptyCard text="No courses in this department yet. Add them from Courses first." />
        ) : visibleCourses.length === 0 ? (
          <EmptyCard text="No courses added to this session yet." />
        ) : (
          visibleCourses.map((co) => {
            const on = offeredSet.has(`${selected.id}|${co.id}`);
            const busy = busyCourse === co.id;
            return (
              <Pressable
                key={co.id}
                disabled={!canEdit || busy}
                onPress={() => toggleCourse(selected, co)}
                style={({ pressed }) => [s.courseRow, on && s.courseRowOn, pressed && s.pressed]}
              >
                <View style={[s.check, on && s.checkOn]}>
                  {busy ? (
                    <ActivityIndicator size="small" color={on ? c.white : c.primary} />
                  ) : (
                    <Text style={[s.checkText, on && { color: c.white }]}>{on ? '✓' : ''}</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.courseCode}>{co.code}</Text>
                  <Text style={s.courseName} numberOfLines={1}>{co.name}</Text>
                  <Text style={s.courseMeta}>
                    {co.creditHours} credit hrs · {co.durationMins} min · {co.roomType}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}

        {canEdit ? (
          <View style={s.actionRow}>
            <Pressable style={[s.actionBtn, { backgroundColor: c.primary }]} onPress={() => openEdit(selected)}>
              <Text style={[s.actionText, { color: c.white }]}>Edit</Text>
            </Pressable>
            <Pressable style={[s.actionBtn, { backgroundColor: c.redSoft }]} onPress={() => confirmDelete(selected)}>
              <Text style={[s.actionText, { color: c.red }]}>Delete</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={s.viewOnly}>View only. Your role can't change sessions.</Text>
        )}
      </ScrollView>
    );
  }

  // ----- list -----
  return (
    <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={s.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Sessions</Text>
          <Text style={s.subtitle}>Student batches and the courses each one takes</Text>
        </View>
        {canEdit ? (
          <Pressable style={s.addBtn} onPress={openNew}>
            <Text style={s.addBtnText}>+ Add</Text>
          </Pressable>
        ) : null}
      </View>

      {loadError ? (
        <Pressable style={s.errorBox} onPress={load}>
          <Text style={s.errorTitle}>Could not load sessions</Text>
          <Text style={s.errorText}>{loadError}</Text>
          <Text style={s.retry}>Tap to try again</Text>
        </Pressable>
      ) : null}

      {!access.canChooseDept ? (
        <View style={s.scopeBanner}>
          <Text style={s.scopeTitle}>{deptName(access.departmentId)}</Text>
          <Text style={s.scopeText}>
            {canEdit ? 'You can add sessions and set their courses.' : 'View only.'}
          </Text>
        </View>
      ) : null}

      <StatsRow>
        <StatTile value={shown.length} label="Sessions" color={c.primary} />
        <StatTile value={totalStudents} label="Students" color={c.sky} />
        <StatTile value={totalOffered} label="Course slots" color={c.mint} />
      </StatsRow>

      {access.canChooseDept ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
          {[{ id: 'all', name: 'All departments' }, ...departments].map((d) => (
            <Chip key={d.id} label={d.name} active={deptFilter === d.id} onPress={() => setDeptFilter(d.id)} />
          ))}
        </ScrollView>
      ) : null}

      {shown.length === 0 ? (
        <EmptyCard text={canEdit ? 'No sessions yet. Tap + Add to create the first one.' : 'No sessions yet.'} />
      ) : (
        shown.map((sec) => (
          <Pressable
            key={sec.id}
            onPress={() => setSelectedId(sec.id)}
            style={({ pressed }) => [s.card, pressed && s.pressed]}
          >
            <View style={s.yearTile}>
              <Text style={s.yearTileText}>{sec.sessionYear || '—'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.cardName} numberOfLines={1}>{sec.name}</Text>
              <Text style={s.cardMeta} numberOfLines={1}>
                {deptName(sec.departmentId)} · {sec.studentCount} students
              </Text>
              <View style={s.tagRow}>
                <View style={[s.tag, { backgroundColor: c.primarySoft }]}>
                  <Text style={[s.tagText, { color: c.primary }]}>{courseCount(sec.id)} courses</Text>
                </View>
                <View style={[s.tag, { backgroundColor: c.mintSoft }]}>
                  <Text style={[s.tagText, { color: c.mint }]}>{classCount(sec.id)} classes</Text>
                </View>
              </View>
            </View>
            <Text style={s.chevron}>›</Text>
          </Pressable>
        ))
      )}

      {isRegistrar ? (
        <Text style={s.note}>Each session has its own course list. The same course can be in several sessions.</Text>
      ) : null}
    </ScrollView>
  );
};

const HeroStat = ({ s, value, label }) => (
  <View style={s.heroStat}>
    <Text style={s.heroStatValue}>{value}</Text>
    <Text style={s.heroStatLabel}>{label}</Text>
  </View>
);

const Field = ({ s, label, error, children }) => (
  <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    {children}
    {error ? <Text style={s.errorTextField}>{error}</Text> : null}
  </View>
);

export default SectionsScreen;

const makeStyles = (c, shadow) =>
  StyleSheet.create({
    scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
    loadingText: { fontSize: 12, color: c.muted, marginTop: 10 },
    pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
    busy: { opacity: 0.6 },
    title: { fontSize: 26, fontWeight: '800', color: c.text },
    subtitle: { fontSize: 12, color: c.muted, marginTop: 3 },
    headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
    addBtn: { backgroundColor: c.primary, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 11, ...shadow },
    addBtnText: { color: c.white, fontSize: 13, fontWeight: '800' },

    errorBox: { backgroundColor: c.redSoft, borderRadius: 18, padding: 14, marginBottom: 14 },
    errorTitle: { fontSize: 13, fontWeight: '800', color: c.red },
    errorText: { fontSize: 11, color: c.red, marginTop: 4 },
    errorTextField: { fontSize: 11, color: c.red, marginTop: 6, fontWeight: '600' },
    retry: { fontSize: 11, fontWeight: '800', color: c.primary, marginTop: 8 },

    scopeBanner: { backgroundColor: c.primarySoft, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 14 },
    scopeTitle: { fontSize: 13, fontWeight: '800', color: c.primary },
    scopeText: { fontSize: 11, color: c.text, marginTop: 3 },

    filterRow: { paddingVertical: 14 },
    card: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: 22, padding: 14, marginBottom: 12, ...shadow },
    yearTile: { width: 62, height: 62, borderRadius: 18, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
    yearTileText: { fontSize: 14, fontWeight: '800', color: c.primary },
    cardName: { fontSize: 15, fontWeight: '800', color: c.text },
    cardMeta: { fontSize: 11, color: c.muted, marginTop: 2 },
    tagRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
    tag: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, marginRight: 6 },
    tagText: { fontSize: 10, fontWeight: '800' },
    chevron: { fontSize: 24, color: c.primary, marginLeft: 8 },
    note: { fontSize: 10, color: c.muted, textAlign: 'center', marginTop: 14, lineHeight: 15 },

    backRow: { marginBottom: 14 },
    backText: { fontSize: 13, fontWeight: '800', color: c.primary },

    hero: { backgroundColor: c.surface, borderRadius: 26, padding: 22, marginBottom: 6, ...shadow },
    yearPill: { alignSelf: 'flex-start', backgroundColor: c.primarySoft, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
    yearPillText: { fontSize: 10, fontWeight: '800', color: c.primary, letterSpacing: 1 },
    heroName: { fontSize: 24, fontWeight: '800', color: c.text, marginTop: 12 },
    heroMeta: { fontSize: 12, color: c.muted, marginTop: 3 },
    heroStats: { flexDirection: 'row', marginTop: 18, marginHorizontal: -6 },
    heroStat: { flex: 1, backgroundColor: c.surfaceAlt, borderRadius: 16, paddingVertical: 12, alignItems: 'center', marginHorizontal: 6 },
    heroStatValue: { fontSize: 18, fontWeight: '800', color: c.text },
    heroStatLabel: { fontSize: 9, color: c.muted, fontWeight: '700', marginTop: 3, textAlign: 'center' },

    sectionLabel: { fontSize: 11, fontWeight: '800', color: c.muted, letterSpacing: 1.2, marginTop: 18, marginBottom: 4 },
    sectionHint: { fontSize: 11, color: c.muted, marginBottom: 12, lineHeight: 16 },
    courseRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: 18, padding: 14, marginBottom: 10, borderWidth: 1.5, borderColor: 'transparent', ...shadow },
    courseRowOn: { borderColor: c.primary, backgroundColor: c.primarySoft },
    check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: c.border, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
    checkOn: { backgroundColor: c.primary, borderColor: c.primary },
    checkText: { fontSize: 14, fontWeight: '800', color: c.primary },
    courseCode: { fontSize: 11, fontWeight: '800', color: c.primary, letterSpacing: 0.5 },
    courseName: { fontSize: 14, fontWeight: '800', color: c.text, marginTop: 2 },
    courseMeta: { fontSize: 11, color: c.muted, marginTop: 3 },

    actionRow: { flexDirection: 'row', marginTop: 16, marginHorizontal: -5 },
    actionBtn: { flex: 1, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginHorizontal: 5 },
    actionText: { fontSize: 14, fontWeight: '800' },
    viewOnly: { fontSize: 12, color: c.muted, textAlign: 'center', marginTop: 16 },

    field: { marginBottom: 18 },
    label: { fontSize: 12, fontWeight: '800', color: c.primary, marginBottom: 8 },
    input: { backgroundColor: c.surface, borderRadius: 16, paddingHorizontal: 14, height: 50, color: c.text, fontSize: 14, borderWidth: 1, borderColor: c.border },
    inputError: { borderColor: c.red },
    chipRow: { paddingVertical: 2 },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap' },
    lockedBox: { backgroundColor: c.primarySoft, borderRadius: 16, padding: 14 },
    lockedText: { fontSize: 14, fontWeight: '800', color: c.primary },
    lockedHint: { fontSize: 11, color: c.muted, marginTop: 4 },
    serverBox: { backgroundColor: c.redSoft, borderRadius: 14, padding: 12, marginBottom: 12 },
    serverText: { fontSize: 12, color: c.red, fontWeight: '700', lineHeight: 17 },
    primaryBtn: { backgroundColor: c.primary, borderRadius: 18, paddingVertical: 16, alignItems: 'center', marginTop: 6, ...shadow },
    primaryBtnText: { color: c.white, fontSize: 15, fontWeight: '800' },
    secondaryBtn: { backgroundColor: c.pinkSoft, borderRadius: 18, paddingVertical: 15, alignItems: 'center', marginTop: 10 },
    secondaryBtnText: { color: c.pink, fontSize: 14, fontWeight: '800' },
  });