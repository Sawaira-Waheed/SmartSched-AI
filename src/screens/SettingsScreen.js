import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useTheme } from '../theme/theme';
import { supabase } from '../lib/supabase';
import {
  changePassword,
  signOutOtherDevices,
  fetchLoginHistory,
  fetchActiveDevices,
  getDeviceId,
} from '../lib/auth';
import { fetchNotificationPrefs, saveNotificationPrefs } from '../lib/data';

const ROLE_LABEL = { registrar: 'Registrar', hod: 'Head of Department', faculty: 'Faculty' };

const timeText = (iso) =>
  new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Which notification each setting controls
const NOTIFY_ROWS = [
  { key: 'clash', glyph: '!', tone: 'red', title: 'Clash alerts', sub: 'When a teacher, section or room is double-booked' },
  { key: 'ai', glyph: '✦', tone: 'primary', title: 'AI suggestions', sub: 'When new scheduling options are ready' },
  { key: 'updates', glyph: '✓', tone: 'mint', title: 'Timetable updates', sub: 'When a class is published or removed' },
  { key: 'summary', glyph: '≡', tone: 'sky', title: 'Daily summary', sub: 'One digest each morning' },
];

const SettingsScreen = ({ navigation, route, themeMode, onToggleTheme }) => {
  const { c, shadow } = useTheme();
  const s = useMemo(() => makeStyles(c, shadow), [c, shadow]);

  const [email, setEmail] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [devices, setDevices] = useState([]);
  const [history, setHistory] = useState([]);
  const [listsLoading, setListsLoading] = useState(true);
  const [listError, setListError] = useState('');

  const [prefs, setPrefs] = useState(null);
  const [prefsError, setPrefsError] = useState('');

  const [showPwd, setShowPwd] = useState(false);
  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' });
  const [pwdErr, setPwdErr] = useState({});
  const [saving, setSaving] = useState(false);

  const isDark = themeMode === 'dark';

  const loadLists = async () => {
    setListsLoading(true);
    setListError('');
    try {
      const [dv, hi] = await Promise.all([fetchActiveDevices(), fetchLoginHistory()]);
      setDevices(dv);
      setHistory(hi);
    } catch (e) {
      setListError(e.message);
    } finally {
      setListsLoading(false);
    }
  };

  const loadPrefs = async () => {
    setPrefsError('');
    try {
      setPrefs(await fetchNotificationPrefs());
    } catch (e) {
      setPrefsError(e.message);
    }
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data?.user?.email || ''));
    getDeviceId().then(setDeviceId);
    loadLists();
    loadPrefs();
  }, []);

  // Flip one setting, save it, and roll back if the save fails
  const togglePref = async (key) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      await saveNotificationPrefs(next);
    } catch (e) {
      setPrefs(prefs);
      Alert.alert('Could not save', e.message);
    }
  };

  const submitPassword = async () => {
    const e = {};
    if (!pwd.current) e.current = 'Enter your current password';
    if (pwd.next.length < 6) e.next = 'Use at least 6 characters';
    if (pwd.confirm !== pwd.next) e.confirm = "Passwords don't match";
    setPwdErr(e);
    if (Object.keys(e).length || !email) return;

    setSaving(true);
    try {
      await changePassword(email, pwd.current, pwd.next);
      setPwd({ current: '', next: '', confirm: '' });
      setShowPwd(false);
      Alert.alert('Password updated', 'Use your new password the next time you sign in.');
    } catch (err) {
      setPwdErr({ current: err.message });
    } finally {
      setSaving(false);
    }
  };

  const signOutOthers = () => {
    Alert.alert(
      'Sign out other devices',
      'Other phones and computers will be signed out. This device stays signed in.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out others',
          style: 'destructive',
          onPress: async () => {
            try {
              await signOutOtherDevices();
              await loadLists();
              Alert.alert('Done', 'Other devices were signed out.');
            } catch (err) {
              Alert.alert('Could not sign out other devices', err.message);
            }
          },
        },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Settings</Text>
      <Text style={s.subtitle}>Account, notifications and security</Text>

      {/* ACCOUNT */}
      <Text style={s.section}>ACCOUNT</Text>
      <View style={s.card}>
        <InfoRow s={s} label="Email" value={email || '…'} />
        <InfoRow s={s} label="Role" value={ROLE_LABEL[route?.params?.role] || '—'} />
        <InfoRow
          s={s}
          label="Department"
          value={route?.params?.departmentId ? route.params.departmentId.toUpperCase() : 'All departments'}
          last
        />
      </View>

      {/* APPEARANCE */}
      <Text style={s.section}>APPEARANCE</Text>
      <View style={s.card}>
        <View style={[s.row, { borderBottomWidth: 0 }]}>
          <View style={[s.iconBox, { backgroundColor: c.primarySoft }]}>
            <Text style={[s.iconGlyph, { color: c.primary }]}>{isDark ? '☀' : '☾'}</Text>
          </View>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={s.rowTitle}>Dark mode</Text>
            <Text style={s.rowSub}>{isDark ? 'Dark teal theme' : 'Light teal theme'} · remembered on this phone</Text>
          </View>
          <Toggle on={isDark} onPress={onToggleTheme} c={c} s={s} />
        </View>
      </View>

      {/* NOTIFICATIONS */}
      <Text style={s.section}>NOTIFICATIONS</Text>
      <View style={s.card}>
        {prefsError ? (
          <Pressable onPress={loadPrefs} style={{ paddingVertical: 14 }}>
            <Text style={s.errorText}>{prefsError}</Text>
            <Text style={s.retry}>Tap to try again</Text>
          </Pressable>
        ) : !prefs ? (
          <ActivityIndicator color={c.primary} style={{ paddingVertical: 16 }} />
        ) : (
          NOTIFY_ROWS.map((row, i) => (
            <View key={row.key} style={[s.row, i === NOTIFY_ROWS.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={[s.iconBox, { backgroundColor: c[`${row.tone}Soft`] }]}>
                <Text style={[s.iconGlyph, { color: c[row.tone] }]}>{row.glyph}</Text>
              </View>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={s.rowTitle}>{row.title}</Text>
                <Text style={s.rowSub}>{row.sub}</Text>
              </View>
              <Toggle on={prefs[row.key]} onPress={() => togglePref(row.key)} c={c} s={s} />
            </View>
          ))
        )}
        <Text style={s.hint}>Saved to your account, so the same choices apply on every device.</Text>
      </View>

      {/* SECURITY */}
      <Text style={s.section}>SECURITY</Text>
      <View style={s.card}>
        <Pressable style={s.linkRow} onPress={() => setShowPwd((v) => !v)}>
          <View style={[s.iconBox, { backgroundColor: c.primarySoft }]}>
            <Text style={[s.iconGlyph, { color: c.primary }]}>●</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.rowTitle}>Change password</Text>
            <Text style={s.rowSub}>Enter your current password to set a new one</Text>
          </View>
          <Text style={s.chev}>{showPwd ? '˄' : '›'}</Text>
        </Pressable>

        {showPwd ? (
          <View style={s.pwdBox}>
            <PwdField s={s} c={c} label="Current password" value={pwd.current} error={pwdErr.current} onChange={(v) => setPwd({ ...pwd, current: v })} />
            <PwdField s={s} c={c} label="New password" value={pwd.next} error={pwdErr.next} onChange={(v) => setPwd({ ...pwd, next: v })} />
            <PwdField s={s} c={c} label="Confirm new password" value={pwd.confirm} error={pwdErr.confirm} onChange={(v) => setPwd({ ...pwd, confirm: v })} />
            <Pressable
              style={({ pressed }) => [s.saveBtn, pressed && s.pressed, saving && { opacity: 0.6 }]}
              onPress={submitPassword}
              disabled={saving}
            >
              <Text style={s.saveBtnText}>{saving ? 'Updating…' : 'Update password'}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable style={[s.linkRow, { borderBottomWidth: 0 }]} onPress={signOutOthers}>
          <View style={[s.iconBox, { backgroundColor: c.amberSoft }]}>
            <Text style={[s.iconGlyph, { color: c.amber }]}>▣</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.rowTitle}>Sign out other devices</Text>
            <Text style={s.rowSub}>Ends sessions on every other phone or computer</Text>
          </View>
          <Text style={s.chev}>›</Text>
        </Pressable>
      </View>

      {/* ACTIVE DEVICES */}
      <Text style={s.section}>ACTIVE DEVICES</Text>
      <View style={s.card}>
        {listsLoading && devices.length === 0 ? (
          <ActivityIndicator color={c.primary} style={{ paddingVertical: 16 }} />
        ) : devices.length === 0 ? (
          <Text style={s.empty}>No devices yet.</Text>
        ) : (
          devices.map((d, i) => {
            const isThis = d.device_id === deviceId;
            return (
              <View key={d.device_id} style={[s.row, i === devices.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={[s.iconBox, { backgroundColor: isThis ? c.mintSoft : c.surfaceAlt }]}>
                  <Text style={[s.iconGlyph, { color: isThis ? c.mint : c.muted }]}>▣</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle} numberOfLines={1}>{d.device_label || 'Unknown device'}</Text>
                  <Text style={s.rowSub}>Last active {timeText(d.last_seen)}</Text>
                </View>
                <View style={[s.pill, { backgroundColor: isThis ? c.mintSoft : c.surfaceAlt }]}>
                  <Text style={[s.pillText, { color: isThis ? c.mint : c.muted }]}>{isThis ? 'THIS DEVICE' : 'OTHER'}</Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* LOGIN HISTORY */}
      <Text style={s.section}>LOGIN HISTORY</Text>
      <View style={s.card}>
        {listError ? (
          <Pressable onPress={loadLists} style={{ paddingVertical: 14 }}>
            <Text style={s.errorText}>{listError}</Text>
            <Text style={s.retry}>Tap to try again</Text>
          </Pressable>
        ) : listsLoading && history.length === 0 ? (
          <ActivityIndicator color={c.primary} style={{ paddingVertical: 16 }} />
        ) : history.length === 0 ? (
          <Text style={s.empty}>No sign-ins recorded yet.</Text>
        ) : (
          history.map((h, i) => (
            <View key={`${h.created_at}-${i}`} style={[s.row, i === history.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={[s.dot, { backgroundColor: h.success ? c.mint : c.red }]} />
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{h.success ? 'Signed in' : 'Failed sign-in'}</Text>
                <Text style={s.rowSub} numberOfLines={1}>
                  {h.device_label || 'Unknown device'} · {timeText(h.created_at)}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      <Text style={s.section}>AUTO SIGN-OUT</Text>
      <View style={s.card}>
        <Text style={s.infoText}>
          For your security, you are signed out after 15 minutes without activity. Any touch or scroll resets the timer.
        </Text>
      </View>

      <Pressable style={({ pressed }) => [s.logoutBtn, pressed && s.pressed]} onPress={() => navigation.logout()}>
        <Text style={s.logoutText}>Log out of this device</Text>
      </Pressable>
    </ScrollView>
  );
};

const InfoRow = ({ s, label, value, last }) => (
  <View style={[s.infoRowLine, last && { borderBottomWidth: 0 }]}>
    <Text style={s.infoLabel}>{label}</Text>
    <Text style={s.infoValue} numberOfLines={1}>{value}</Text>
  </View>
);

const Toggle = ({ on, onPress, c, s }) => (
  <Pressable onPress={onPress} hitSlop={8} style={[s.track, { backgroundColor: on ? c.primary : c.border }]}>
    <View style={[s.knob, on && s.knobOn]} />
  </Pressable>
);

const PwdField = ({ s, c, label, value, error, onChange }) => (
  <View style={{ marginBottom: 12 }}>
    <Text style={s.fieldLabel}>{label}</Text>
    <TextInput
      style={[s.input, error && s.inputError]}
      value={value}
      onChangeText={onChange}
      secureTextEntry
      autoCapitalize="none"
      placeholderTextColor={c.muted}
    />
    {error ? <Text style={s.errorText}>{error}</Text> : null}
  </View>
);

export default SettingsScreen;

const makeStyles = (c, shadow) =>
  StyleSheet.create({
    scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40 },
    pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
    title: { fontSize: 26, fontWeight: '800', color: c.text },
    subtitle: { fontSize: 12, color: c.muted, marginTop: 3 },
    section: { fontSize: 11, fontWeight: '800', color: c.muted, letterSpacing: 1.2, marginTop: 22, marginBottom: 10 },

    card: { backgroundColor: c.surface, borderRadius: 22, paddingHorizontal: 16, ...shadow },
    empty: { fontSize: 12, color: c.muted, paddingVertical: 16, textAlign: 'center' },
    hint: { fontSize: 10, color: c.muted, paddingVertical: 12 },
    infoText: { fontSize: 12, color: c.text, lineHeight: 18, paddingVertical: 14 },

    row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.border },
    infoRowLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.border },
    infoLabel: { fontSize: 12, color: c.muted, fontWeight: '700' },
    infoValue: { fontSize: 13, color: c.text, fontWeight: '700', maxWidth: '62%', textAlign: 'right' },

    iconBox: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    iconGlyph: { fontSize: 16, fontWeight: '800' },
    rowTitle: { fontSize: 14, fontWeight: '800', color: c.text },
    rowSub: { fontSize: 11, color: c.muted, marginTop: 2 },

    track: { width: 46, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
    knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: c.white, alignSelf: 'flex-start' },
    knobOn: { alignSelf: 'flex-end' },

    linkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.border },
    chev: { fontSize: 22, color: c.primary, marginLeft: 8 },
    pwdBox: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: c.border },
    fieldLabel: { fontSize: 12, fontWeight: '800', color: c.primary, marginBottom: 8 },
    input: { backgroundColor: c.surfaceAlt, borderRadius: 16, paddingHorizontal: 14, height: 48, color: c.text, fontSize: 14, borderWidth: 1.5, borderColor: 'transparent' },
    inputError: { borderColor: c.red },
    errorText: { fontSize: 11, color: c.red, marginTop: 6, fontWeight: '600' },
    retry: { fontSize: 11, fontWeight: '800', color: c.primary, marginTop: 6 },
    saveBtn: { backgroundColor: c.primary, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
    saveBtnText: { color: c.white, fontSize: 14, fontWeight: '800' },

    pill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, marginLeft: 8 },
    pillText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
    dot: { width: 10, height: 10, borderRadius: 5, marginRight: 14 },

    logoutBtn: { backgroundColor: c.redSoft, borderRadius: 18, paddingVertical: 15, alignItems: 'center', marginTop: 24 },
    logoutText: { fontSize: 14, fontWeight: '800', color: c.red },
  });