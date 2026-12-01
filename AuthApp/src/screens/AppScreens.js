// Screens used while logged in: home (token), security (2FA), sessions, account.
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { authed, refreshSession, tokenInfo } from '../api';
import { useAuth } from '../AuthContext';
import { prefs, secure } from '../storage';
import { Button, Card, Code, DemoHelper, Field, H, Message, P, Title, useAction } from '../ui';

const time = (seconds) => new Date(seconds * 1000).toLocaleTimeString();
const short = (value) => (value ? `${value.slice(0, 28)}...` : '(empty)');

export function Home() {
  const { user } = useAuth();
  const [, setTick] = useState(0);
  const [stored, setStored] = useState({});
  const [result, setResult] = useState('');
  const { busy, error, run } = useAction();

  const readStorage = async () => setStored({ refresh: await secure.get('refreshToken'), email: await prefs.get('lastEmail') });
  useEffect(() => {
    readStorage();
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const { accessToken, secondsLeft } = tokenInfo();
  return (
    <View>
      <Title sub={user.email}>{`Hello, ${user.name}`}</Title>
      <Message error={error} info={result} />
      <Access />
      <Card>
        <H>Token-based authentication</H>
        <P>Access token (JWT, kept in memory):</P>
        <Code>{short(accessToken)}</Code>
        <P>{secondsLeft ? `Expires in ${secondsLeft}s` : 'Expired: it is renewed automatically on the next request.'}</P>
        <Button title="Call protected API" busy={busy} onPress={() => run(async () => {
          const data = await authed('GET', '/api/me');
          setResult(`Server accepted the token for ${data.user.email} at ${new Date().toLocaleTimeString()}.`);
          await readStorage();
        })} />
        <Button kind="secondary" title="Refresh tokens now" onPress={() => run(async () => {
          await refreshSession();
          setResult('New access token and new refresh token issued.');
          await readStorage();
        })} />
      </Card>
      <Card>
        <H>What is stored on this device</H>
        <P>{secure.label}</P>
        <Code>{`refreshToken = ${short(stored.refresh)}`}</Code>
        <P>{prefs.label}</P>
        <Code>{`lastEmail = ${stored.email || '(empty)'}`}</Code>
        <P>The password is never stored on the device.</P>
      </Card>
    </View>
  );
}

/** Identification, authentication and authorization side by side. */
function Access() {
  const { user, setUser } = useAuth();
  const [output, setOutput] = useState('');
  const { error, run } = useAction();

  const open = (path) => run(async () => {
    setOutput('');
    const data = await authed('GET', path);
    const rows = data.records || data.users;
    setOutput(`200 OK\n${rows.map((r) => Object.values(r).join(' | ')).join('\n')}`);
  });
  const setRole = (role) => run(async () => {
    const data = await authed('POST', '/api/dev/role', { role });
    setUser(data.user); setOutput(data.message);
  });

  return (
    <Card>
      <H>Who are you, and what may you do?</H>
      <P>{`Identification: ${user.userNo} (${user.email})`}</P>
      <P>Authentication: proven at log in.</P>
      <P>{`Authorization: role "${user.role}"`}</P>
      <Message error={error} />
      <Button kind="secondary" title="My records (any role)" onPress={() => open('/api/records/mine')} />
      <Button kind="secondary" title="All students (teacher, admin)" onPress={() => open('/api/records/all')} />
      <Button kind="secondary" title="Manage users (admin only)" onPress={() => open('/api/admin/users')} />
      {output ? <Code>{output}</Code> : null}
      <View style={{ borderWidth: 1, borderColor: '#E0C36A', backgroundColor: '#FFF6D8', borderRadius: 10, padding: 6, marginTop: 8 }}>
        <P>Demo only: switch my role to test access.</P>
        {['student', 'teacher', 'admin'].map((role) => (
          <Button key={role} kind="link" title={`Become ${role}`} onPress={() => setRole(role)} />
        ))}
      </View>
    </Card>
  );
}

export function Security() {
  const { user, setUser } = useAuth();
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [backupCodes, setBackupCodes] = useState(null);
  const { busy, error, info, setInfo, run } = useAction();

  return (
    <View>
      <Title sub="Two-factor authentication">Security</Title>
      <Message error={error} info={info} />
      <Card>
        <H>{user.twoFactorEnabled ? '2FA is ON' : '2FA is OFF'}</H>
        {user.twoFactorEnabled ? (
          <View>
            <P>{`Unused backup codes: ${user.backupCodesLeft}`}</P>
            {backupCodes ? (
              <View>
                <P>Save these backup codes now. They are shown only once and each works one time.</P>
                <Code>{backupCodes.join('\n')}</Code>
              </View>
            ) : null}
            <Field label="Password (to turn 2FA off)" value={password} onChangeText={setPassword} secureTextEntry />
            <Button kind="dangerButton" title="Turn off 2FA" busy={busy} onPress={() => run(async () => {
              const data = await authed('POST', '/api/2fa/disable', { password });
              setPassword(''); setBackupCodes(null); setUser(data.user); setInfo(data.message);
            })} />
          </View>
        ) : setup ? (
          <View>
            <P>1. In Google or Microsoft Authenticator choose "Enter a setup key" (time based) and type:</P>
            <Code>{setup.secret}</Code>
            <P>2. Enter the 6-digit code the app shows.</P>
            <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
            <Button title="Enable 2FA" busy={busy} onPress={() => run(async () => {
              const data = await authed('POST', '/api/2fa/enable', { code });
              setSetup(null); setCode(''); setBackupCodes(data.backupCodes); setUser(data.user); setInfo(data.message);
            })} />
            <DemoHelper type="totp" email={user.email} onCode={setCode} />
          </View>
        ) : (
          <View>
            <P>Add a second step at log in: a time-based code from your phone.</P>
            <Button title="Set up 2FA" busy={busy} onPress={() => run(async () => setSetup(await authed('POST', '/api/2fa/setup')))} />
          </View>
        )}
      </Card>
    </View>
  );
}

export function Sessions() {
  const [list, setList] = useState([]);
  const { busy, error, info, setInfo, run } = useAction();
  const load = async () => setList((await authed('GET', '/api/sessions')).sessions);
  useEffect(() => { run(load); }, []);

  const revoke = (body) => run(async () => {
    const data = await authed('POST', '/api/sessions/revoke', body);
    await load();
    setInfo(data.message);
  });

  return (
    <View>
      <Title sub="Session management">Active sessions</Title>
      <Message error={error} info={info} />
      {list.map((s) => (
        <Card key={s.id}>
          <H>{`${s.device}${s.current ? '  (this device)' : ''}`}</H>
          <P>{`Method: ${s.method}`}</P>
          <P>{`Started ${time(s.createdAt)} | last active ${time(s.lastSeen)}`}</P>
          <P>{`Expires if idle until ${time(s.expiresAt)}`}</P>
          {s.current ? null : <Button kind="secondary" title="End this session" onPress={() => revoke({ id: s.id })} />}
        </Card>
      ))}
      <Button title="Reload list" busy={busy} onPress={() => run(load)} />
      <Button kind="secondary" title="Log out all other devices" onPress={() => revoke({ others: true })} />
    </View>
  );
}

export function Account() {
  const { user, setUser, signOut } = useAuth();
  const [name, setName] = useState(user.name);
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, error, info, setInfo, run } = useAction();

  return (
    <View>
      <Title sub="Account management">Your account</Title>
      <Message error={error} info={info} />
      <Card>
        <H>Profile</H>
        <P>{`${user.email} | ${user.verified ? 'verified' : 'not verified'}`}</P>
        <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Button title="Save name" busy={busy} onPress={() => run(async () => {
          const data = await authed('PATCH', '/api/me', { name });
          setUser(data.user); setInfo(data.message);
        })} />
      </Card>
      <Card>
        <H>Change password</H>
        <Field label="Current password" value={currentPassword} onChangeText={setCurrent} secureTextEntry />
        <Field label="New password" value={newPassword} onChangeText={setNew} secureTextEntry />
        <Button title="Update password" onPress={() => run(async () => {
          const data = await authed('POST', '/api/me/password', { currentPassword, newPassword });
          setCurrent(''); setNew(''); setInfo(data.message);
        })} />
      </Card>
      <Card>
        <H>Delete account</H>
        <Field label="Password" value={deletePassword} onChangeText={setDeletePassword} secureTextEntry />
        {confirmDelete ? <Text>This cannot be undone.</Text> : null}
        <Button kind="dangerButton" title={confirmDelete ? 'Yes, delete my account' : 'Delete account'} onPress={() => {
          if (!confirmDelete) return setConfirmDelete(true);
          run(async () => {
            await authed('POST', '/api/me/delete', { password: deletePassword });
            await signOut('Your account was deleted.');
          });
        }} />
      </Card>
      <Button kind="secondary" title="Log out" onPress={() => signOut()} />
    </View>
  );
}
