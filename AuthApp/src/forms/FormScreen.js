// One screen that renders and validates any of the form definitions.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { pickFile } from '../pickFile';
import { Button, Card, colors } from '../ui';
import { FORMS, initialValues, validateForm } from './definitions';

const optionsOf = (field, values) => (typeof field.options === 'function' ? field.options(values) : field.options);

function Control({ field, values, value, onChange, onBlur }) {
  if (field.type === 'choice') {
    const options = optionsOf(field, values);
    if (!options.length) return <Text style={styles.hint}>{field.emptyHint}</Text>;
    return (
      <View style={styles.chips}>
        {options.map((option) => (
          <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: value === option }}
            style={[styles.chip, value === option && styles.chipOn]} onPress={() => { onChange(option); onBlur(); }}>
            <Text style={[styles.chipText, value === option && styles.chipTextOn]}>{option}</Text>
          </Pressable>
        ))}
      </View>
    );
  }
  if (field.type === 'switch') {
    return <Switch accessibilityLabel={field.label} value={value} onValueChange={(v) => { onChange(v); onBlur(); }} />;
  }
  if (field.type === 'file') {
    return (
      <View>
        <Button kind="secondary" title={value ? 'Choose another file' : 'Select CV'} onPress={async () => {
          const name = await pickFile();
          if (name) onChange(name);
          onBlur();
        }} />
        <Text style={styles.hint}>{value || 'No file selected'}</Text>
      </View>
    );
  }
  return (
    <TextInput
      accessibilityLabel={field.label} style={[styles.input, field.type === 'multiline' && styles.multiline]}
      value={value} onChangeText={onChange} onBlur={onBlur} autoCapitalize="none"
      secureTextEntry={field.type === 'password'} multiline={field.type === 'multiline'}
      keyboardType={field.keyboard} maxLength={field.maxLength} placeholder={field.placeholder} placeholderTextColor="#98A6A0"
    />
  );
}

export default function FormScreen({ route, navigation }) {
  const form = FORMS.find((f) => f.id === route.params.id);
  const [values, setValues] = useState(() => initialValues(form));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [success, setSuccess] = useState('');
  const errors = validateForm(form, values);
  const invalid = Object.keys(errors).length > 0;

  const change = (name) => (value) => {
    setSuccess('');
    if (form.disableWhenInvalid) setTouched((t) => ({ ...t, [name]: true }));
    setValues((old) => {
      const next = { ...old, [name]: value };
      // Clear a choice that is no longer offered (e.g. doctor after changing department).
      for (const f of form.fields) {
        if (typeof f.options === 'function' && next[f.name] && !f.options(next).includes(next[f.name])) next[f.name] = '';
      }
      return next;
    });
  };

  const submit = () => {
    setSubmitted(true);
    if (invalid) return setSuccess('');
    if (form.confirmScreen) {
      const { pin, ...safeValues } = values;            // never pass the PIN around
      return navigation.navigate('Confirm', { id: form.id, values: safeValues });
    }
    setSuccess(form.success(values));
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Card>
        {form.fields.map((field) => {
          const error = (submitted || touched[field.name]) && errors[field.name];
          return (
            <View key={field.name} style={styles.field}>
              <Text style={styles.label}>{field.label}</Text>
              <Control field={field} values={values} value={values[field.name]} onChange={change(field.name)}
                onBlur={() => setTouched((t) => ({ ...t, [field.name]: true }))} />
              {field.counter ? <Text style={styles.hint}>{`${values[field.name].trim().length} characters`}</Text> : null}
              {error ? <Text style={styles.error}>{error}</Text> : null}
            </View>
          );
        })}
        {submitted && invalid ? <Text style={styles.error}>Please correct the fields marked above.</Text> : null}
        <Button title={form.submit} onPress={submit} disabled={form.disableWhenInvalid && invalid} />
        {success ? <View style={styles.success}><Text style={styles.successText}>{success}</Text></View> : null}
      </Card>
    </ScrollView>
  );
}

/** Confirmation step before a transfer is completed. */
export function ConfirmScreen({ route, navigation }) {
  const form = FORMS.find((f) => f.id === route.params.id);
  const { values } = route.params;
  const [done, setDone] = useState(false);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Card>
        <Text style={styles.label}>Check the details before you confirm</Text>
        {form.fields.filter((f) => !f.secret).map((f) => (
          <View key={f.name} style={styles.row}>
            <Text style={styles.hint}>{f.label.split(' (')[0]}</Text>
            <Text style={styles.value}>{values[f.name] || '-'}</Text>
          </View>
        ))}
        {done ? (
          <View>
            <View style={styles.success}><Text style={styles.successText}>{form.success(values)}</Text></View>
            <Button title="Back to exercises" onPress={() => navigation.popToTop()} />
          </View>
        ) : (
          <View>
            <Button title="Confirm transfer" onPress={() => setDone(true)} />
            <Button kind="secondary" title="Edit details" onPress={() => navigation.goBack()} />
          </View>
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 14 },
  field: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: '#FFFFFF', color: colors.text },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 18, paddingVertical: 7, paddingHorizontal: 12 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextOn: { color: '#FFFFFF', fontWeight: '700' },
  hint: { fontSize: 13, color: colors.muted, marginTop: 4 },
  error: { fontSize: 13, color: colors.danger, marginTop: 4 },
  success: { backgroundColor: colors.soft, borderRadius: 10, padding: 12, marginTop: 10 },
  successText: { color: colors.ok, fontWeight: '700' },
  row: { borderBottomWidth: 1, borderColor: colors.border, paddingVertical: 6 },
  value: { fontSize: 15, color: colors.text },
});
