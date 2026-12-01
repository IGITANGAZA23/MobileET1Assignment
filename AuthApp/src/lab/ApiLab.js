// The 8 HTTP class exercises, each with a button that shows the real result.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { OTHER_ORIGIN } from '../config';
import { Button, Card, Code, H, P, colors } from '../ui';
import { cachedGet, clearCache, throttle, toProduct } from './cache';
import { assertSecureUrl, http } from './http';
import { loadDirectory } from './services';

const show = (value) => (typeof value === 'string' ? value : JSON.stringify(value, null, 2));

/** A card that collects output lines from its buttons. */
function Exercise({ number, title, about, actions, children }) {
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const run = (action) => async () => {
    setBusy(true); setOut('');
    const lines = [];
    const log = (line) => { lines.push(show(line)); setOut(lines.join('\n')); };
    try { await action(log); } catch (e) { log(`Handled error: ${e.message}`); }
    setBusy(false);
  };
  return (
    <Card>
      <H>{`${number}. ${title}`}</H>
      <P>{about}</P>
      {children}
      {actions.map(([label, action]) => <Button key={label} kind="secondary" title={label} onPress={run(action)} />)}
      {busy ? <ActivityIndicator color={colors.primary} /> : null}
      {out ? <Code>{out}</Code> : null}
    </Card>
  );
}

function ProductSearch() {
  const [search, setSearch] = useState('');
  const [state, setState] = useState({ loading: true, items: [], error: '' });
  useEffect(() => {
    let active = true;
    // Debounce: wait until the user stops typing before asking the server.
    const timer = setTimeout(async () => {
      setState((s) => ({ ...s, loading: true }));
      try {
        const { data } = await http(`/api/lab/products?search=${encodeURIComponent(search)}`, { retries: 1 });
        if (active) setState({ loading: false, items: data.items.map(toProduct), error: '' });
      } catch (e) {
        if (active) setState({ loading: false, items: [], error: e.message });
      }
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [search]);
  return (
    <View>
      <TextInput accessibilityLabel="Search products" placeholder="Search products" style={styles.input} value={search} onChangeText={setSearch} />
      {state.loading ? <ActivityIndicator color={colors.primary} /> : null}
      {state.error ? <Text style={styles.error}>{state.error}</Text> : null}
      <FlatList
        data={state.items} keyExtractor={(item) => item.id} scrollEnabled={false}
        ListEmptyComponent={state.loading ? null : <P>No products found.</P>}
        renderItem={({ item }) => <Text style={styles.item}>{`${item.name} - ${item.price}${item.inStock ? '' : ' (out of stock)'}`}</Text>}
      />
    </View>
  );
}

class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View>
        <Text style={styles.error}>{`This part crashed but the app is still running: ${this.state.error.message}`}</Text>
        <Button kind="link" title="Reset" onPress={() => this.setState({ error: null })} />
      </View>
    );
  }
}
const Broken = () => { throw new Error('simulated rendering bug'); };
function CrashDemo() {
  const [crash, setCrash] = useState(false);
  return (
    <ErrorBoundary key={String(crash)}>
      {crash ? <Broken /> : <Button kind="link" title="Crash a component" onPress={() => setCrash(true)} />}
    </ErrorBoundary>
  );
}

export default function ApiLab() {
  const [clicks, setClicks] = useState({ pressed: 0, ran: 0 });
  const throttled = useRef(throttle(() => setClicks((c) => ({ ...c, ran: c.ran + 1 })), 2000));
  const PRODUCTS = '/api/lab/products';

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Exercise number={1} title="Caching and optimization" about="Fresh for 10 s, then revalidated with an ETag."
        actions={[
          ['Load with cache', async (log) => { const r = await cachedGet(PRODUCTS); log(`Source: ${r.source}`); log(`${r.data.total_count} products`); }],
          ['Clear cache', async (log) => { await clearCache(PRODUCTS); log('Cache cleared.'); }],
        ]} />

      <Exercise number={2} title="Rate limiting and throttling" about="The server allows 5 requests per 10 s. The app also throttles taps."
        actions={[['Send 8 requests', async (log) => {
          for (let i = 1; i <= 8; i++) {
            try { const { data } = await http('/api/lab/limited'); log(`#${i}: 200 OK, ${data.remaining} left`); }
            catch (e) { log(`#${i}: ${e.status} blocked, retry after ${e.retryAfter}s`); }
          }
        }]]}>
        <Button title="Tap me quickly (throttled to 1 per 2 s)" onPress={() => { setClicks((c) => ({ ...c, pressed: c.pressed + 1 })); throttled.current(); }} />
        <P>{`Taps: ${clicks.pressed} | actions run: ${clicks.ran}`}</P>
      </Exercise>

      <Exercise number={3} title="Secure communication" about="HTTPS rule, bearer tokens and security headers."
        actions={[['Check addresses and headers', async (log) => {
          for (const url of ['https://example.com/api', 'http://example.com/api']) {
            try { assertSecureUrl(url); log(`Allowed: ${url}`); } catch (e) { log(e.message); }
          }
          const { headers } = await http('/api/lab/ping');
          log(`X-Content-Type-Options: ${headers.get('X-Content-Type-Options') || '(hidden cross-origin)'}`);
          log(`X-Frame-Options: ${headers.get('X-Frame-Options') || '(hidden cross-origin)'}`);
        }]]} />

      <Exercise number={4} title="Data parsing and transformation" about="Server JSON is converted into what the screen needs."
        actions={[['Show raw and transformed', async (log) => {
          const { data } = await http(`${PRODUCTS}/3`);
          log('Raw (server):'); log(data); log('Transformed (app):'); log(toProduct(data));
        }]]} />

      <Exercise number={5} title="Handle CORS-related issues" about="Browsers only; phone apps are not limited by CORS."
        actions={[['Test two cross-origin calls', async (log) => {
          if (!OTHER_ORIGIN) return log('CORS does not apply on a phone.');
          const ok = await http('/api/lab/ping', { base: OTHER_ORIGIN, headers: { 'X-Client': 'AuthApp' } });
          log(`Allowed by server: ${ok.data.message} (origin ${ok.data.yourOrigin})`);
          try { await http('/api/lab/no-cors', { base: OTHER_ORIGIN }); log('Unexpectedly allowed.'); }
          catch (e) { log(`No CORS header -> browser blocked it. ${e.message}`); }
        }]]} />

      <Card>
        <H>6. Implement data fetching</H>
        <P>GET with a query parameter, loading and empty states.</P>
        <ProductSearch />
      </Card>

      <Exercise number={7} title="Configure external services" about="Base URL and timeout live in src/lab/services.js."
        actions={[['Load users from external service', async (log) => {
          const { users, note } = await loadDirectory();
          log(note);
          users.forEach((u) => log(`${u.name} <${u.email}>`));
        }]]} />

      <Exercise number={8} title="Exception handling" about="Status codes, timeouts, retries and an error boundary."
        actions={[
          ['404 Not found', async () => { await http(`${PRODUCTS}/99`); }],
          ['422 Invalid data', async () => { await http('/api/lab/echo', { method: 'POST', body: { name: '' } }); }],
          ['500 with 2 retries', async (log) => { await http('/api/lab/error', { retries: 2, onRetry: (n) => log(`Retry ${n}...`) }); }],
          ['Timeout', async () => { await http('/api/lab/slow', { timeout: 1000 }); }],
        ]}>
        <CrashDemo />
      </Exercise>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 14 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: '#FFFFFF', marginBottom: 8 },
  item: { fontSize: 14, color: colors.text, paddingVertical: 4 },
  error: { color: colors.danger, fontSize: 13 },
});
