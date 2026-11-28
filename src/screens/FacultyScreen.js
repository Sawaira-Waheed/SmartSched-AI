import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/theme';
import { getAccess, inScope } from '../utils/permissions';
import { fetchFaculty, fetchDepartments, fetchTimetable, fetchCourses, fetchSections, saveFaculty } from '../lib/data';

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const loadTone = (hours, max, c) => {
  if (hours > max) return { color: c.red, soft: c.redSoft, label: 'Overloaded' };
  if (hours / max > 0.85) return { color: c.amber, soft: c.amberSoft, label: 'Near limit' };
  return { color: c.mint, soft: c.mintSoft, label: 'Comfortable' };
};

const initialOf = (name) => (name || '?').replace(/^(Dr\.|Ms\.|Mr\.|Prof\.)\s*/, '').charAt(0).toUpperCase();

const FacultyScreen = ({ route }) => {
  const { c, shadow } = useTheme();
  const s = useMemo(() => makeStyles(c, shadow), [c, shadow]);
  const access = getAccess(route?.params);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [faculty, setFaculty] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [courses, setCourses] = useState([]);
  const [sections, setSections] = useState([]);

  const [query, setQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [editHours, setEditHours] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [fa, de, tt, co, se] = await Promise.all([
        fetchFaculty(),
        fetchDepartments(),
        fetchTimetable(),
        fetchCourses(),
        fetchSections(),
      ]);
      setFaculty(fa);
      setDepartments(de);
      setTimetable(tt);
      setCourses(co);
      setSections(se);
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
  const classesOf = (facultyId) => timetable.filter((t) => t.facultyId === facultyId);
  const hoursOf = (facultyId) => classesOf(facultyId).reduce((sum, t) => sum + t.durationMins, 0) / 60;
  const courseName = (id) => courses.find((co) => co.id === id)?.name || 'Course';
  const sectionName = (id) => sections.find((sec) => sec.id === id)?.name || '';

  const scoped = faculty.filter((f) => inScope(access, f));
  const q = query.trim().toLowerCase();
  const filtered = scoped.filter((f) => {
    const deptOk = !access.canChooseDept || deptFilter === 'all' || f.departmentId === deptFilter;
    const queryOk = !q || f.name.toLowerCase().includes(q) || f.email.toLowerCase().includes(q);
    return deptOk && queryOk;
  });

  const selected = scoped.find((f) => f.id === selectedId);
  const overloaded = scoped.filter((f) => hoursOf(f.id) > f.maxHoursPerWeek).length;
  const totalClasses = scoped.reduce((sum, f) => sum + classesOf(f.id).length, 0);

  const startEditHours = (teacher) => {
    setEditHours(String(teacher.maxHoursPerWeek));
  };

  const saveHours = async () => {
    const hours = Number(editHours);
    if (!hours || hours < 1 || hours > 40) {
      Alert.alert('Check the hours', 'Enter a value between 1 and 40.');
      return;
    }
    setSaving(true);
    try {
      await saveFaculty({
        id: selected.id,
        name: selected.name,
        email: selected.email,
        departmentId: selected.departmentId,
        maxHoursPerWeek: hours,
      });
      setEditHours(null);
      await load();
    } catch (e) {
      Alert.alert('Could not save', e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading && faculty.length === 0) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={c.primary} />
        <Text style={s.loadingText}>Loading faculty…</Text>
      </View>
    );
  }

  // ----- details -----
  if (selected) {
    const hours = hoursOf(selected.id);
    const max = selected.maxHoursPerWeek;
    const percent = Math.min((hours / max) * 100, 100);
    const tone = loadTone(hours, max, c);
    const classes = classesOf(selected.id).sort(
      (a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day) || a.start.localeCompare(b.start),
    );

    return (
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => { setSelectedId(null); setEditHours(null); }} style={s.backRow}>
          <Text style={s.backText}>← All faculty</Text>
        </Pressable>

        <View style={s.profileWrap}>
          <View style={s.avatarLg}>
            <Text style={s.avatarLgText}>{initialOf(selected.name)}</Text>
          </View>
          <Text style={s.profileName} numberOfLines={1}>{selected.name}</Text>
          <Text style={s.profileMeta} numberOfLines={1}>{deptName(selected.departmentId)}</Text>
          <Text style={s.profileMeta} numberOfLines={1}>{selected.email}</Text>
        </View>

        <View style={s.card}>
          <View style={s.rowBetween}>
            <Text style={s.cardTitle}>Weekly load</Text>
            <View style={[s.toneChip, { backgroundColor: tone.soft }]}>
              <Text style={[s.toneText, { color: tone.color }]}>{tone.label}</Text>
            </View>
          </View>

          <View style={s.loadNumbers}>
            <Text style={[s.loadBig, { color: tone.color }]}>{hours}</Text>
            <Text style={s.loadOf}>of {max} hrs</Text>
          </View>
          <View style={s.track}>
            <View style={[s.fill, { width: `${percent}%`, backgroundColor: tone.color }]} />
          </View>

          {access.canEdit ? (
            editHours === null ? (
              <Pressable style={s.editBtn} onPress={() => startEditHours(selected)}>
                <Text style={s.editBtnText}>Change weekly hour limit</Text>
              </Pressable>
            ) : (
              <View style={{ marginTop: 14 }}>
                <Text style={s.label}>Max hours per week</Text>
                <TextInput
                  style={s.input}
                  keyboardType="number-pad"
                  value={editHours}
                  onChangeText={setEditHours}
                />
                <View style={s.actionRow}>
                  <Pressable style={[s.actionBtn, { backgroundColor: c.surfaceAlt }]} onPress={() => setEditHours(null)}>
                    <Text style={[s.actionText, { color: c.muted }]}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    disabled={saving}
                    style={[s.actionBtn, { backgroundColor: c.primary }, saving && s.busy]}
                    onPress={saveHours}
                  >
                    <Text style={[s.actionText, { color: c.white }]}>{saving ? 'Saving…' : 'Save'}</Text>
                  </Pressable>
                </View>
              </View>
            )
          ) : (
            <Text style={s.viewOnly}>View only. Only the HOD or Registrar can change this.</Text>
          )}
        </View>

        <Text style={s.sectionLabel}>ASSIGNED CLASSES</Text>
        {classes.length === 0 ? (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>No classes assigned yet. Assign them from Timetable.</Text>
          </View>
        ) : (
          classes.map((t) => (
            <View key={t.id} style={s.classCard}>
              <View style={s.dayBadge}>
                <Text style={s.dayBadgeText}>{t.day.toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.classTitle} numberOfLines={1}>{courseName(t.courseId)}</Text>
                <Text style={s.classMeta} numberOfLines={1}>
                  {t.start} · {t.durationMins} min · {sectionName(t.sectionId)} · Room {t.roomId}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    );
  }

  // ----- list -----
  return (
    <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Faculty</Text>
      <Text style={s.subtitle}>Teachers, workload and assignments</Text>

      {loadError ? (
        <Pressable style={s.errorBox} onPress={load}>
          <Text style={s.errorTitle}>Could not load faculty</Text>
          <Text style={s.errorText}>{loadError}</Text>
          <Text style={s.retry}>Tap to try again</Text>
        </Pressable>
      ) : null}

      {!access.canChooseDept ? (
        <View style={s.scopeBanner}>
          <Text style={s.scopeTitle}>{deptName(access.departmentId)}</Text>
          <Text style={s.scopeText}>
            {access.canEdit ? 'Teachers in your department. Add them from Accounts.' : 'View only. Showing your department.'}
          </Text>
        </View>
      ) : null}

      <View style={s.statsRow}>
        <StatTile s={s} value={scoped.length} label="Teachers" color={c.primary} />
        <StatTile s={s} value={totalClasses} label="Classes" color={c.sky} />
        <StatTile s={s} value={overloaded} label="Overloaded" color={overloaded ? c.red : c.mint} />
      </View>

      <View style={s.searchBox}>
        <Text style={s.searchIcon}>⌕</Text>
        <TextInput
          style={s.searchInput}
          placeholder="Search by name or email"
          placeholderTextColor={c.muted}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      {access.canChooseDept ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow} keyboardShouldPersistTaps="handled">
          {[{ id: 'all', name: 'All departments' }, ...departments].map((d) => {
            const active = deptFilter === d.id;
            return (
              <Pressable key={d.id} onPress={() => setDeptFilter(d.id)} style={[s.chip, active && s.chipActive]}>
                <Text style={[s.chipText, active && s.chipTextActive]}>{d.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {filtered.length === 0 ? (
        <View style={s.emptyCard}>
          <Text style={s.emptyText}>
            {scoped.length === 0 ? 'No teachers yet. Add HOD or Faculty accounts from Accounts.' : 'No faculty match your search.'}
          </Text>
        </View>
      ) : (
        filtered.map((f) => {
          const hours = hoursOf(f.id);
          const percent = Math.min((hours / f.maxHoursPerWeek) * 100, 100);
          const tone = loadTone(hours, f.maxHoursPerWeek, c);
          return (
            <Pressable
              key={f.id}
              onPress={() => setSelectedId(f.id)}
              style={({ pressed }) => [s.card, s.listCard, pressed && s.pressed]}
            >
              <View style={s.avatar}>
                <Text style={s.avatarText}>{initialOf(f.name)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={s.rowBetween}>
                  <Text style={s.cardName} numberOfLines={1}>{f.name}</Text>
                  <View style={[s.toneChip, { backgroundColor: tone.soft }]}>
                    <Text style={[s.toneText, { color: tone.color }]}>{tone.label}</Text>
                  </View>
                </View>
                <Text style={s.cardMeta} numberOfLines={1}>{deptName(f.departmentId)}</Text>
                <View style={s.miniTrack}>
                  <View style={[s.miniFill, { width: `${percent}%`, backgroundColor: tone.color }]} />
                </View>
                <Text style={s.miniText}>{hours} of {f.maxHoursPerWeek} hrs</Text>
              </View>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
};

const StatTile = ({ s, value, label, color }) => (
  <View style={s.statTile}>
    <Text style={[s.statValue, { color }]}>{value}</Text>
    <Text style={s.statLabel} numberOfLines={1}>{label}</Text>
  </View>
);

export default FacultyScreen;

const makeStyles = (c, shadow) =>
  StyleSheet.create({
    scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
    loadingText: { fontSize: 12, color: c.muted, marginTop: 10 },
    pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
    busy: { opacity: 0.6 },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    title: { fontSize: 26, fontWeight: '800', color: c.text },
    subtitle: { fontSize: 12, color: c.muted, marginTop: 3, marginBottom: 16 },

    errorBox: { backgroundColor: c.redSoft, borderRadius: 18, padding: 14, marginBottom: 14 },
    errorTitle: { fontSize: 13, fontWeight: '800', color: c.red },
    errorText: { fontSize: 11, color: c.red, marginTop: 4 },
    retry: { fontSize: 11, fontWeight: '800', color: c.primary, marginTop: 8 },

    scopeBanner: { backgroundColor: c.primarySoft, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 14 },
    scopeTitle: { fontSize: 13, fontWeight: '800', color: c.primary },
    scopeText: { fontSize: 11, color: c.text, marginTop: 3, lineHeight: 16 },

    statsRow: { flexDirection: 'row', marginHorizontal: -5, marginBottom: 16 },
    statTile: { flex: 1, backgroundColor: c.surface, borderRadius: 18, paddingVertical: 14, alignItems: 'center', marginHorizontal: 5, ...shadow },
    statValue: { fontSize: 22, fontWeight: '800' },
    statLabel: { fontSize: 10, color: c.muted, fontWeight: '700', marginTop: 3 },

    searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: 18, paddingHorizontal: 14, marginBottom: 12, ...shadow },
    searchIcon: { fontSize: 18, color: c.primary, marginRight: 8 },
    searchInput: { flex: 1, height: 48, color: c.text, fontSize: 14 },

    filterRow: { paddingBottom: 14 },
    chip: { backgroundColor: c.surface, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, marginRight: 8, ...shadow },
    chipActive: { backgroundColor: c.primary },
    chipText: { fontSize: 12, fontWeight: '800', color: c.text },
    chipTextActive: { color: c.white },

    card: { backgroundColor: c.surface, borderRadius: 22, padding: 16, marginBottom: 12, ...shadow },
    listCard: { flexDirection: 'row', alignItems: 'center' },
    avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
    avatarText: { color: c.primary, fontSize: 18, fontWeight: '800' },
    cardName: { flex: 1, fontSize: 15, fontWeight: '800', color: c.text, marginRight: 8 },
    cardMeta: { fontSize: 11, color: c.muted, marginTop: 2 },
    toneChip: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
    toneText: { fontSize: 10, fontWeight: '800' },
    miniTrack: { height: 6, borderRadius: 3, backgroundColor: c.surfaceAlt, marginTop: 10, overflow: 'hidden' },
    miniFill: { height: '100%', borderRadius: 3 },
    miniText: { fontSize: 10, color: c.muted, marginTop: 5, fontWeight: '600' },

    emptyCard: { backgroundColor: c.surface, borderRadius: 22, padding: 24, alignItems: 'center', ...shadow },
    emptyText: { fontSize: 13, color: c.muted, textAlign: 'center', lineHeight: 19 },

    backRow: { marginBottom: 14 },
    backText: { fontSize: 13, fontWeight: '800', color: c.primary },
    profileWrap: { alignItems: 'center', marginBottom: 18 },
    avatarLg: { width: 84, height: 84, borderRadius: 42, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    avatarLgText: { color: c.primary, fontSize: 32, fontWeight: '800' },
    profileName: { fontSize: 20, fontWeight: '800', color: c.text, maxWidth: '100%' },
    profileMeta: { fontSize: 12, color: c.muted, marginTop: 3, maxWidth: '100%' },

    loadNumbers: { flexDirection: 'row', alignItems: 'baseline', marginTop: 12 },
    loadBig: { fontSize: 34, fontWeight: '800' },
    loadOf: { fontSize: 13, color: c.muted, fontWeight: '700', marginLeft: 6 },
    track: { height: 10, borderRadius: 5, backgroundColor: c.surfaceAlt, marginTop: 12, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: 5 },

    editBtn: { borderWidth: 1.5, borderColor: c.primary, borderRadius: 16, paddingVertical: 12, alignItems: 'center', marginTop: 16 },
    editBtnText: { fontSize: 13, fontWeight: '800', color: c.primary },
    label: { fontSize: 12, fontWeight: '800', color: c.primary, marginBottom: 8 },
    input: { backgroundColor: c.surfaceAlt, borderRadius: 16, paddingHorizontal: 14, height: 50, color: c.text, fontSize: 14 },
    actionRow: { flexDirection: 'row', marginTop: 14, marginHorizontal: -5 },
    actionBtn: { flex: 1, borderRadius: 16, paddingVertical: 13, alignItems: 'center', marginHorizontal: 5 },
    actionText: { fontSize: 14, fontWeight: '800' },
    viewOnly: { fontSize: 12, color: c.muted, textAlign: 'center', marginTop: 16 },

    sectionLabel: { fontSize: 11, fontWeight: '800', color: c.muted, letterSpacing: 1.2, marginTop: 14, marginBottom: 10 },
    classCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: 18, padding: 12, marginBottom: 10, ...shadow },
    dayBadge: { width: 50, height: 50, borderRadius: 14, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    dayBadgeText: { fontSize: 11, fontWeight: '800', color: c.primary },
    classTitle: { fontSize: 14, fontWeight: '800', color: c.text },
    classMeta: { fontSize: 11, color: c.muted, marginTop: 3 },
  });