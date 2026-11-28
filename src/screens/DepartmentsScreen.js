import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/theme';
import { getAccess, ROLE } from '../utils/permissions';
import { supabase } from '../lib/supabase';
import { fetchDepartments, fetchFaculty, fetchCourses, fetchSections } from '../lib/data';
import { StatsRow, StatTile, EmptyCard } from '../components/ui';

// A short, lowercase code made from the name, for example "Computer Science" -> "cs" or "computer-science"
const makeCode = (name) =>
  name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const DepartmentsScreen = ({ route }) => {
  const { c, shadow } = useTheme();
  const s = useMemo(() => makeStyles(c, shadow), [c, shadow]);
  const access = getAccess(route?.params);
  const isRegistrar = access.role === ROLE.REGISTRAR;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [departments, setDepartments] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [courses, setCourses] = useState([]);
  const [sections, setSections] = useState([]);

  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [de, fa, co, se] = await Promise.all([
        fetchDepartments(),
        fetchFaculty(),
        fetchCourses(),
        fetchSections(),
      ]);
      setDepartments(de);
      setFaculty(fa);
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

  // HOD and Faculty only see their own department
  const visible = departments.filter((d) => !access.scoped || d.id === access.departmentId);

  const count = (list, deptId) => list.filter((x) => x.departmentId === deptId || x.department_id === deptId).length;

  const codeTaken = (code) => departments.some((d) => d.id === code);

  const addDepartment = async () => {
    setSubmitted(true);
    setFormError('');
    const name = newName.trim();
    const code = (newCode.trim() || makeCode(name)).toLowerCase();
    if (!name) return;
    if (!code || !/^[a-z0-9-]+$/.test(code)) {
      setFormError('The code can only use letters, numbers and dashes.');
      return;
    }
    if (codeTaken(code)) {
      setFormError('A department with this code already exists. Choose another code.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('departments').insert({ id: code, name });
      if (error) throw new Error(error.message);
      setNewName('');
      setNewCode('');
      setSubmitted(false);
      setAdding(false);
      await load();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const saveName = async (dept) => {
    const name = editName.trim();
    if (!name) {
      Alert.alert('Name is required');
      return;
    }
    try {
      const { error } = await supabase.from('departments').update({ name }).eq('id', dept.id);
      if (error) throw new Error(error.message);
      setEditingId(null);
      await load();
    } catch (e) {
      Alert.alert('Could not rename', e.message);
    }
  };

  const removeDepartment = (dept) => {
    const linked = count(faculty, dept.id) + count(courses, dept.id) + count(sections, dept.id);
    if (linked > 0) {
      Alert.alert(
        'Cannot delete yet',
        `${dept.name} still has ${linked} teacher, course or section record(s). Move or delete those first.`,
      );
      return;
    }
    Alert.alert('Delete department', `Remove ${dept.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const { error } = await supabase.from('departments').delete().eq('id', dept.id);
            if (error) throw new Error(error.message);
            await load();
          } catch (e) {
            Alert.alert('Could not delete', e.message);
          }
        },
      },
    ]);
  };

  if (loading && departments.length === 0) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={c.primary} />
        <Text style={s.loadingText}>Loading departments…</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={s.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Departments</Text>
          <Text style={s.subtitle}>
            {isRegistrar ? 'Every department in the university' : 'Your department'}
          </Text>
        </View>
        {isRegistrar ? (
          <Pressable style={s.addBtn} onPress={() => setAdding((v) => !v)}>
            <Text style={s.addBtnText}>{adding ? 'Close' : '+ Add'}</Text>
          </Pressable>
        ) : null}
      </View>

      {loadError ? (
        <Pressable style={s.errorBox} onPress={load}>
          <Text style={s.errorTitle}>Could not load departments</Text>
          <Text style={s.errorText}>{loadError}</Text>
          <Text style={s.retry}>Tap to try again</Text>
        </Pressable>
      ) : null}

      <StatsRow>
        <StatTile value={visible.length} label="Departments" color={c.primary} />
        <StatTile value={faculty.filter((f) => !access.scoped || f.departmentId === access.departmentId).length} label="Teachers" color={c.sky} />
        <StatTile value={courses.filter((x) => !access.scoped || x.departmentId === access.departmentId).length} label="Courses" color={c.mint} />
      </StatsRow>

      {adding && isRegistrar ? (
        <View style={s.card}>
          <Text style={s.cardTitle}>New department</Text>

          <Text style={s.label}>Name</Text>
          <TextInput
            style={[s.input, submitted && !newName.trim() && s.inputError]}
            placeholder="e.g. Electrical Engineering"
            placeholderTextColor={c.muted}
            value={newName}
            onChangeText={(v) => {
              setNewName(v);
              setFormError('');
            }}
          />
          {submitted && !newName.trim() ? <Text style={s.errorText}>Name is required</Text> : null}

          <Text style={[s.label, { marginTop: 14 }]}>Short code (optional)</Text>
          <TextInput
            style={s.input}
            placeholder={newName.trim() ? makeCode(newName) : 'e.g. ee'}
            placeholderTextColor={c.muted}
            value={newCode}
            onChangeText={(v) => {
              setNewCode(v);
              setFormError('');
            }}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={s.hint}>Used inside the system. Letters, numbers and dashes only. Leave blank to use the name.</Text>

          {formError ? (
            <View style={s.serverBox}>
              <Text style={s.serverText}>{formError}</Text>
            </View>
          ) : null}

          <Pressable
            disabled={saving}
            style={({ pressed }) => [s.primaryBtn, pressed && s.pressed, saving && s.busy]}
            onPress={addDepartment}
          >
            {saving ? <ActivityIndicator color={c.white} /> : <Text style={s.primaryBtnText}>Create department</Text>}
          </Pressable>
        </View>
      ) : null}

      <Text style={s.sectionLabel}>{isRegistrar ? 'ALL DEPARTMENTS' : 'YOUR DEPARTMENT'}</Text>

      {visible.length === 0 ? (
        <EmptyCard text="No departments yet. The Registrar adds them here." />
      ) : (
        visible.map((d) => {
          const teachers = count(faculty, d.id);
          const courseCount = count(courses, d.id);
          const sectionCount = count(sections, d.id);
          const editing = editingId === d.id;
          return (
            <View key={d.id} style={s.row}>
              <View style={s.codeTile}>
                <Text style={s.codeText} numberOfLines={1}>{d.id.toUpperCase()}</Text>
              </View>

              <View style={{ flex: 1 }}>
                {editing ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <TextInput
                      style={[s.input, { flex: 1, height: 42 }]}
                      value={editName}
                      onChangeText={setEditName}
                      autoFocus
                    />
                    <Pressable onPress={() => saveName(d)} hitSlop={8} style={s.inlineBtn}>
                      <Text style={s.inlineBtnText}>Save</Text>
                    </Pressable>
                    <Pressable onPress={() => setEditingId(null)} hitSlop={8} style={s.inlineBtn}>
                      <Text style={[s.inlineBtnText, { color: c.muted }]}>Cancel</Text>
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <Text style={s.name} numberOfLines={1}>{d.name}</Text>
                    <Text style={s.meta}>
                      {teachers} teachers · {courseCount} courses · {sectionCount} sections
                    </Text>
                  </>
                )}
              </View>

              {isRegistrar && !editing ? (
                <View style={{ alignItems: 'flex-end' }}>
                  <Pressable
                    onPress={() => {
                      setEditingId(d.id);
                      setEditName(d.name);
                    }}
                    hitSlop={8}
                  >
                    <Text style={s.linkText}>Rename</Text>
                  </Pressable>
                  <Pressable onPress={() => removeDepartment(d)} hitSlop={8} style={{ marginTop: 10 }}>
                    <Text style={[s.linkText, { color: c.red }]}>Delete</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          );
        })
      )}

      <Text style={s.note}>
        {isRegistrar
          ? 'A department with teachers, courses or sections can’t be deleted until those are moved or removed.'
          : 'Only the Registrar adds or renames departments.'}
      </Text>
    </ScrollView>
  );
};

export default DepartmentsScreen;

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
    addBtn: { backgroundColor: c.primary, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 11 },
    addBtnText: { color: c.white, fontSize: 13, fontWeight: '800' },

    errorBox: { backgroundColor: c.redSoft, borderRadius: 18, padding: 14, marginTop: 14 },
    errorTitle: { fontSize: 13, fontWeight: '800', color: c.red },
    errorText: { fontSize: 11, color: c.red, marginTop: 6, fontWeight: '600' },
    retry: { fontSize: 11, fontWeight: '800', color: c.primary, marginTop: 8 },

    card: { backgroundColor: c.surface, borderRadius: 22, padding: 18, marginTop: 14, ...shadow },
    cardTitle: { fontSize: 15, fontWeight: '800', color: c.text, marginBottom: 14 },
    label: { fontSize: 12, fontWeight: '800', color: c.primary, marginBottom: 8 },
    input: { backgroundColor: c.surfaceAlt, borderRadius: 16, paddingHorizontal: 14, height: 50, color: c.text, fontSize: 14, borderWidth: 1.5, borderColor: 'transparent' },
    inputError: { borderColor: c.red },
    hint: { fontSize: 10, color: c.muted, marginTop: 6, lineHeight: 15 },
    serverBox: { backgroundColor: c.redSoft, borderRadius: 14, padding: 12, marginTop: 12 },
    serverText: { fontSize: 12, color: c.red, fontWeight: '700', lineHeight: 17 },
    primaryBtn: { backgroundColor: c.primary, borderRadius: 18, paddingVertical: 15, alignItems: 'center', justifyContent: 'center', minHeight: 52, marginTop: 16, ...shadow },
    primaryBtnText: { color: c.white, fontSize: 15, fontWeight: '800' },

    sectionLabel: { fontSize: 11, fontWeight: '800', color: c.muted, letterSpacing: 1.2, marginTop: 22, marginBottom: 10 },
    row: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: 20, padding: 14, marginBottom: 10, ...shadow },
    codeTile: { width: 58, height: 52, borderRadius: 16, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 12, paddingHorizontal: 4 },
    codeText: { fontSize: 11, fontWeight: '800', color: c.primary },
    name: { fontSize: 15, fontWeight: '800', color: c.text },
    meta: { fontSize: 11, color: c.muted, marginTop: 3 },
    linkText: { fontSize: 12, fontWeight: '800', color: c.primary },
    inlineBtn: { marginLeft: 10 },
    inlineBtnText: { fontSize: 13, fontWeight: '800', color: c.primary },

    note: { fontSize: 10, color: c.muted, textAlign: 'center', marginTop: 16, lineHeight: 15 },
  });