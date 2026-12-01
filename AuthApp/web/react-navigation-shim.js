// Browser stand-in for the parts of React Navigation's stack navigator that this app uses.
// On a phone the real @react-navigation libraries are used.
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from './react-native-shim';

export const NavigationContainer = ({ children }) => children;

export function createNativeStackNavigator() {
  const Screen = () => null;

  function Navigator({ children, initialRouteName }) {
    const screens = Object.fromEntries(React.Children.toArray(children).map((c) => [c.props.name, c.props]));
    const counter = useRef(0);
    const entry = (name, params) => ({ name, params, key: `${name}-${counter.current++}` });
    const [stack, setStack] = useState(() => [entry(initialRouteName)]);
    const current = useRef(stack);
    const returnParams = useRef(null);
    current.current = stack;

    // The browser's Back button pops the stack, like Android's back button.
    useEffect(() => {
      window.history.replaceState({ depth: 1 }, '');
      const onPop = (e) => {
        const depth = e.state?.depth || 1;
        const params = returnParams.current;
        returnParams.current = null;
        setStack((s) => {
          if (depth >= s.length) return s;
          const next = s.slice(0, depth);
          if (params) next[depth - 1] = { ...next[depth - 1], params };
          return next;
        });
      };
      window.addEventListener('popstate', onPop);
      return () => window.removeEventListener('popstate', onPop);
    }, []);

    const push = (name, params) => {
      window.history.pushState({ depth: current.current.length + 1 }, '');
      current.current = [...current.current, entry(name, params)];
      setStack(current.current);
    };
    const pop = (count = 1) => {
      const n = Math.min(count, current.current.length - 1);
      if (n > 0) window.history.go(-n);
    };
    const navigation = {
      push,
      pop,
      goBack: () => pop(1),
      popToTop: () => pop(current.current.length - 1),
      navigate: (name, params) => {
        const top = current.current[current.current.length - 1];
        if (top.name !== name) return push(name, params);
        setStack((s) => [...s.slice(0, -1), { ...top, params }]);
      },
      popTo: (name, params) => {
        const index = current.current.map((r) => r.name).lastIndexOf(name);
        if (index < 0) return push(name, params);
        returnParams.current = params;
        pop(current.current.length - 1 - index);
      },
    };

    return (
      <View style={{ flex: 1 }}>
        {stack.map((route, i) => {
          const top = i === stack.length - 1;
          const { component: Component, options } = screens[route.name];
          const title = (typeof options === 'function' ? options({ route, navigation }) : options)?.title || route.name;
          // Screens underneath stay mounted (hidden) so they keep their state.
          return (
            <div key={route.key} className={i > 0 ? 'slide-in' : undefined}
              style={{ display: top ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderColor: '#D3DCD8', paddingTop: 30, paddingBottom: 10, paddingHorizontal: 10 }}>
                {i > 0 ? (
                  <Pressable onPress={navigation.goBack} style={{ paddingRight: 12 }}>
                    <Text style={{ color: '#0F6E56', fontWeight: '700', fontSize: 15 }}>‹ Back</Text>
                  </Pressable>
                ) : null}
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#17211D' }}>{title}</Text>
              </View>
              <Component route={route} navigation={navigation} />
            </div>
          );
        })}
      </View>
    );
  }

  return { Navigator, Screen };
}
