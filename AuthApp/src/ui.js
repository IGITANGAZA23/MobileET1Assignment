// Small reusable components.
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { post } from './api';

export const colors = { bg: '#F4F6F5', card: '#FFFFFF', primary: '#0F6E56', text: '#17211D', muted: '#5C6B65', border: '#D3DCD8', danger: '#B3261E', ok: '#0F6E56', soft: '#E3F1EC' };

export const Title = ({ children, sub }) => (
  <View style={styles.titleBox}>
    <Text style={styles.title}>{children}</Text>
    {sub ? <Text style={styles.muted}>{sub}</Text> : null}
  </View>
);
export const Card = ({ children }) => <View style={styles.card}>{children}</View>;
export const H = ({ children }) => <Text style={styles.h}>{children}</Text>;
export const P = ({ children }) => <Text style={styles.muted}>{children}</Text>;
export const Code = ({ children }) => <Text selectable style={styles.code}>{children}</Text>;

export function Field({ label, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} autoCapitalize="none" accessibilityLabel={label} placeholderTextColor="#98A6A0" {...props} />
    </View>
  );
}

export function Button({ title, onPress, kind = 'primary', busy, disabled }) {
  return (
    <Pressable accessibilityRole="button" disabled={busy || disabled} onPress={onPress}
      style={[styles.button, styles[kind], (busy || disabled) && styles.busy]}>
      {busy ? <ActivityIndicator color={kind === 'primary' || kind === 'dangerButton' ? '#FFFFFF' : colors.primary} />
        : <Text style={[styles.buttonText, kind === 'secondary' && styles.secondaryText, kind === 'link' && styles.linkText]}>{title}</Text>}
    </Pressable>
  );
}

export function Message({ error, info }) {
  if (!error && !info) return null;
  return (
    <View style={[styles.message, error ? styles.messageError : styles.messageInfo]}>
      <Text style={{ color: error ? colors.danger : colors.ok }}>{error || info}</Text>
    </View>
  );
}

/** Runs an async action with loading and error state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const run = async (fn) => {
    setBusy(true); setError(''); setInfo('');
    try { await fn(); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  return { busy, error, info, setInfo, run };
}

/** Stands in for the e-mail inbox or the authenticator app while testing. */
export function DemoHelper({ type, email, onCode }) {
  const [note, setNote] = useState('');
  const fetchCode = async () => {
    try {
      if (type === 'totp') {
        const { code } = await post('/api/dev/totp', { email });
        setNote(`Authenticator code: ${code}`); onCode(code);
      } else {
        const { messages } = await post('/api/dev/inbox', { email });
        if (!messages.length) return setNote('The demo inbox is empty.');
        setNote(`E-mail code (${messages[0].purpose}): ${messages[0].code}`); onCode(messages[0].code);
      }
    } catch (e) { setNote(e.message); }
  };
  return (
    <View style={styles.demo}>
      <Button kind="link" title={type === 'totp' ? 'Demo: get authenticator code' : 'Demo: open e-mail inbox'} onPress={fetchCode} />
      {note ? <Text style={styles.demoText}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  titleBox: { marginBottom: 16 },
  title: { fontSize: 26, fontWeight: '700', color: colors.text, marginBottom: 4 },
  h: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: 8 },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 20, marginBottom: 6 },
  card: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 14 },
  code: { fontFamily: 'monospace', fontSize: 13, backgroundColor: colors.soft, color: colors.text, padding: 8, borderRadius: 6, marginBottom: 8 },
  field: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, backgroundColor: '#FFFFFF', color: colors.text },
  button: { borderRadius: 10, paddingVertical: 12, paddingHorizontal: 12, alignItems: 'center', marginTop: 6 },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.soft },
  dangerButton: { backgroundColor: colors.danger },
  link: { paddingVertical: 8 },
  busy: { opacity: 0.6 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  secondaryText: { color: colors.primary },
  linkText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  message: { borderRadius: 10, padding: 10, marginBottom: 12 },
  messageError: { backgroundColor: '#FCEBEA' },
  messageInfo: { backgroundColor: colors.soft },
  demo: { borderWidth: 1, borderColor: '#E0C36A', backgroundColor: '#FFF6D8', borderRadius: 10, paddingHorizontal: 10, marginTop: 12 },
  demoText: { textAlign: 'center', color: colors.text, fontSize: 14, paddingBottom: 10 },
});
