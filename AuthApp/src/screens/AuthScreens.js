// Screens used while logged out: login, register, verify, 2FA, e-mail code, password reset.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { post } from '../api';
import { useAuth } from '../AuthContext';
import { DEVICE_NAME } from '../config';
import { prefs } from '../storage';
import { Button, Card, DemoHelper, Field, Message, Title, useAction } from '../ui';

export default function AuthScreens() {
  const [route, setRoute] = useState({ name: 'login' });
  const go = (name, params = {}) => setRoute({ name, ...params });
  const Screen = { login: Login, register: Register, verify: Verify, twofactor: TwoFactor, emailcode: EmailCode, forgot: Forgot }[route.name];
  return <Screen key={route.name} go={go} {...route} />;
}

/** After password or e-mail code: log in, or go to the second factor. */
function useFinishLogin(go) {
  const { signIn } = useAuth();
  return (data) => (data.twoFactorRequired ? go('twofactor', { challenge: data.challenge, email: data.email }) : signIn(data));
}

function Login({ go, message, email: initialEmail }) {
  const [email, setEmail] = useState(initialEmail || '');
  const [password, setPassword] = useState('');
  const { notice } = useAuth();
  const { busy, error, run } = useAction();
  const finish = useFinishLogin(go);

  useEffect(() => { if (!initialEmail) prefs.get('lastEmail').then((v) => v && setEmail(v)); }, []);

  const submit = () => run(async () => {
    try {
      await finish(await post('/api/login', { identifier: email, password, device: DEVICE_NAME }));
    } catch (e) {
      if (e.needsVerification) return go('verify', { email: e.email, message: e.message });
      throw e;
    }
  });

  return (
    <View>
      <Title sub="Log in to continue">Welcome back</Title>
      <Message error={error} info={message || notice} />
      <Card>
        <Field label="E-mail or user ID" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@example.com or AUTH-0001" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry onSubmitEditing={submit} />
        <Button title="Log in" onPress={submit} busy={busy} />
        <Button kind="secondary" title="Log in with an e-mail code" onPress={() => go('emailcode', { email })} />
        <Button kind="link" title="Forgot password?" onPress={() => go('forgot', { email })} />
      </Card>
      <Button kind="link" title="New here? Create an account" onPress={() => go('register')} />
    </View>
  );
}

function Register({ go }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const { busy, error, run } = useAction();

  const submit = () => run(async () => {
    if (form.password !== form.confirm) throw new Error('Passwords do not match.');
    const data = await post('/api/register', form);
    go('verify', { email: data.email, message: data.message });
  });

  return (
    <View>
      <Title sub="User registration">Create account</Title>
      <Message error={error} />
      <Card>
        <Field label="Full name" value={form.name} onChangeText={set('name')} autoCapitalize="words" />
        <Field label="E-mail" value={form.email} onChangeText={set('email')} keyboardType="email-address" />
        <Field label="Password (8+ characters, letter and number)" value={form.password} onChangeText={set('password')} secureTextEntry />
        <Field label="Confirm password" value={form.confirm} onChangeText={set('confirm')} secureTextEntry onSubmitEditing={submit} />
        <Button title="Register" onPress={submit} busy={busy} />
      </Card>
      <Button kind="link" title="I already have an account" onPress={() => go('login')} />
    </View>
  );
}

function Verify({ go, email, message }) {
  const [code, setCode] = useState('');
  const { busy, error, info, setInfo, run } = useAction();
  return (
    <View>
      <Title sub={email}>Verify your e-mail</Title>
      <Message error={error} info={info || message} />
      <Card>
        <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
        <Button title="Verify" busy={busy} onPress={() => run(async () => {
          const data = await post('/api/verify', { email, code });
          go('login', { email, message: data.message });
        })} />
        <Button kind="link" title="Send a new code" onPress={() => run(async () => setInfo((await post('/api/resend', { email })).message))} />
        <DemoHelper type="email" email={email} onCode={setCode} />
      </Card>
      <Button kind="link" title="Back to log in" onPress={() => go('login', { email })} />
    </View>
  );
}

function TwoFactor({ go, challenge, email }) {
  const [code, setCode] = useState('');
  const { signIn } = useAuth();
  const { busy, error, run } = useAction();
  const submit = () => run(async () => signIn(await post('/api/login/2fa', { challenge, code })));
  return (
    <View>
      <Title sub="Step 2 of 2">Two-factor check</Title>
      <Message error={error} />
      <Card>
        <Field label="Authenticator code or backup code" value={code} onChangeText={setCode} onSubmitEditing={submit} />
        <Button title="Confirm" onPress={submit} busy={busy} />
        <DemoHelper type="totp" email={email} onCode={setCode} />
      </Card>
      <Button kind="link" title="Cancel" onPress={() => go('login', { email })} />
    </View>
  );
}

function EmailCode({ go, email: initialEmail }) {
  const [email, setEmail] = useState(initialEmail || '');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, info, setInfo, run } = useAction();
  const finish = useFinishLogin(go);
  return (
    <View>
      <Title sub="Passwordless authentication">Log in with a code</Title>
      <Message error={error} info={info} />
      <Card>
        <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Button kind={sent ? 'secondary' : 'primary'} title={sent ? 'Send again' : 'Send code'} busy={busy} onPress={() => run(async () => {
          setInfo((await post('/api/login/code/request', { email })).message);
          setSent(true);
        })} />
        {sent ? (
          <View>
            <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
            <Button title="Log in" busy={busy} onPress={() => run(async () => finish(await post('/api/login/code/verify', { email, code, device: DEVICE_NAME })))} />
            <DemoHelper type="email" email={email} onCode={setCode} />
          </View>
        ) : null}
      </Card>
      <Button kind="link" title="Back to password log in" onPress={() => go('login', { email })} />
    </View>
  );
}

function Forgot({ go, email: initialEmail }) {
  const [email, setEmail] = useState(initialEmail || '');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, info, setInfo, run } = useAction();
  return (
    <View>
      <Title sub="Account recovery">Reset password</Title>
      <Message error={error} info={info} />
      <Card>
        <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <Button kind={sent ? 'secondary' : 'primary'} title={sent ? 'Send again' : 'Send reset code'} busy={busy} onPress={() => run(async () => {
          setInfo((await post('/api/password/forgot', { email })).message);
          setSent(true);
        })} />
        {sent ? (
          <View>
            <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
            <Field label="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
            <Button title="Change password" busy={busy} onPress={() => run(async () => {
              const data = await post('/api/password/reset', { email, code, newPassword });
              go('login', { email, message: data.message });
            })} />
            <DemoHelper type="email" email={email} onCode={setCode} />
          </View>
        ) : null}
      </Card>
      <Button kind="link" title="Back to log in" onPress={() => go('login', { email })} />
    </View>
  );
}
