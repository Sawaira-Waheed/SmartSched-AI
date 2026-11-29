import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/theme';
import { getAccess, ROLE } from '../utils/permissions';
import { fetchSignInHistory, fetchPeople } from '../lib/auth';
import { Chip, StatsRow, StatTile, EmptyCard } from '../components/ui';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'ok', label: 'Signed in' },
  { key: 'failed', label: 'Failed' },
];

const ROLE_LABEL = { registrar: 'Registrar', hod: 'HOD', faculty: 'Faculty' };
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const timeText = (iso) =>
  new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const SignInHistoryScreen = ({ route }) => {
  const { c, shadow } = useTheme();
  const s = useMemo(() => makeStyles(c, shadow), [c, shadow]);
  const access = getAccess(route?.params);
  const isRegistrar = access.role === ROLE.REGISTRAR;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [rows, setRows] = useState([]);
  const [people, setPeople] = useState({});
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [hi, pe] = await Promise.all([fetchSignInHistory(), fetchPeople()]);
      setRows(hi);
      setPeople(Object.fromEntries(pe.map((p) => [p.id, p])));
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isRegistrar) load();
    else setLoading(false);
  }, []);

  const personFor = (row) => (row.user_id ? people[row.user_id] : null);

  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => {
    if (filter === 'ok' && !r.success) return false;
    if (filter === 'failed' && r.success) return false;
    if (!q) return true;
    const p = personFor(r);
    return (r.email || '').toLowerCase().includes(q) || (p?.full_name || '').toLowerCase().includes(q);
  });

  const now = Date.now();
  const last24 = rows.filter((r) => now - new Date(r.created_at).getTime() < DAY);
  const okToday = last24.filter((r) => r.success).length;
  const failed24 = last24.filter((r) => !r.success).length;
  const accountsUsed = new Set(rows.filter((r) => r.success && r.user_id).map((r) => r.user_id)).size;

  // The same email failing 3 or more times in the last hour
  const hourAgo = now - HOUR;
  const failCounts = {};
  rows.forEach((r) => {
    if (!r.success && new Date(r.created_at).getTime() >= hourAgo) {
      const key = (r.email || '').toLowerCase();
      failCounts[key] = (failCounts[key] || 0) + 1;
    }
  });
  const repeated = Object.entries(failCounts).filter(([, n]) => n >= 3);

  if (!isRegistrar) {
    return (
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={s.title}>Sign-in history</Text>
        <Text style={s.subtitle}>Every sign-in across the university</Text>
        <View style={{ height: 16 }} />
        <EmptyCard text="Sign-in history is available to the Registrar only." />
      </ScrollView>
    );
  }

  if (loading && rows.length === 0) {
    return (
      <View style={s.center}>
        <ActivityIndicator color={c.primary} />
        <Text style={s.loadingText}>Loading sign-ins…</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Sign-in history</Text>
      <Text style={s.subtitle}>Every sign-in and failed attempt, newest first</Text>

      {loadError ? (
        <Pressable style={s.errorBox} onPress={load}>
          <Text style={s.errorTitle}>Could not load sign-ins</Text>
          <Text style={s.errorText}>{loadError}</Text>
          <Text style={s.retry}>Tap to try again</Text>
        </Pressable>
      ) : null}

      <View style={{ height: 16 }} />

      <StatsRow>
        <StatTile value={okToday} label="Signed in (24h)" color={c.mint} />
        <StatTile value={failed24} label="Failed (24h)" color={failed24 ? c.red : c.mint} />
        <StatTile value={accountsUsed} label="Accounts used" color={c.primary} />
      </StatsRow>

      {repeated.length > 0 ? (
        <View style={s.alertBox}>
          <Text style={s.alertTitle}>Repeated failed sign-ins</Text>
          {repeated.map(([email, n]) => (
            <Text key={email} style={s.alertText}>
              {email} · {n} failed attempts in the last hour
            </Text>
          ))}
          <Text style={s.alertHint}>Check with the account owner, or suspend the account in Accounts if needed.</Text>
        </View>
      ) : null}

      <View style={s.searchBox}>
        <Text style={s.searchIcon}>⌕</Text>
        <TextInput
          style={s.searchInput}
          placeholder="Search by name or email"
          placeholderTextColor={c.muted}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
        {FILTERS.map((f) => (
          <Chip key={f.key} label={f.label} active={filter === f.key} onPress={() => setFilter(f.key)} />
        ))}
      </ScrollView>

      {shown.length === 0 ? (
        <EmptyCard text="No sign-ins match this filter." />
      ) : (
        shown.map((r) => {
          const p = personFor(r);
          return (
            <View key={r.id} style={s.row}>
              <View style={[s.dot, { backgroundColor: r.success ? c.mint : c.red }]} />
              <View style={{ flex: 1 }}>
                <Text style={s.name} numberOfLines={1}>
                  {p?.full_name || (r.success ? 'Unknown account' : 'Unknown email')}
                </Text>
                <Text style={s.email} numberOfLines={1}>
                  {r.email}
                  {p ? ` · ${ROLE_LABEL[p.role] || p.role}` : ''}
                </Text>
                <Text style={s.meta} numberOfLines={1}>
                  {r.device_label || 'Unknown device'} · {timeText(r.created_at)}
                </Text>
              </View>
              <View style={[s.pill, { backgroundColor: r.success ? c.mintSoft : c.redSoft }]}>
                <Text style={[s.pillText, { color: r.success ? c.mint : c.red }]}>
                  {r.success ? 'SIGNED IN' : 'FAILED'}
                </Text>
              </View>
            </View>
          );
        })
      )}

      <Text style={s.note}>Showing the latest 300 sign-ins. Restored sessions are not logged again.</Text>
    </ScrollView>
  );
};

export default SignInHistoryScreen;

const makeStyles = (c, shadow) =>
  StyleSheet.create({
    scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
    loadingText: { fontSize: 12, color: c.muted, marginTop: 10 },
    pressed: { opacity: 0.9 },
    title: { fontSize: 26, fontWeight: '800', color: c.text },
    subtitle: { fontSize: 12, color: c.muted, marginTop: 3 },

    errorBox: { backgroundColor: c.redSoft, borderRadius: 18, padding: 14, marginTop: 14 },
    errorTitle: { fontSize: 13, fontWeight: '800', color: c.red },
    errorText: { fontSize: 11, color: c.red, marginTop: 4 },
    retry: { fontSize: 11, fontWeight: '800', color: c.primary, marginTop: 8 },

    alertBox: { backgroundColor: c.amberSoft, borderRadius: 18, padding: 14, marginBottom: 14 },
    alertTitle: { fontSize: 13, fontWeight: '800', color: c.text, marginBottom: 6 },
    alertText: { fontSize: 12, color: c.text, lineHeight: 18 },
    alertHint: { fontSize: 11, color: c.muted, marginTop: 6, lineHeight: 16 },

    searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: 18, paddingHorizontal: 14, marginBottom: 12, ...shadow },
    searchIcon: { fontSize: 18, color: c.primary, marginRight: 8 },
    searchInput: { flex: 1, height: 48, color: c.text, fontSize: 14 },
    filterRow: { paddingBottom: 14 },

    row: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: 20, padding: 14, marginBottom: 10, ...shadow },
    dot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
    name: { fontSize: 14, fontWeight: '800', color: c.text },
    email: { fontSize: 11, color: c.muted, marginTop: 2 },
    meta: { fontSize: 10, color: c.muted, marginTop: 3 },
    pill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, marginLeft: 8 },
    pillText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },

    note: { fontSize: 10, color: c.muted, textAlign: 'center', marginTop: 16, lineHeight: 15 },
  });