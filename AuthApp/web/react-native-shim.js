// A very small browser implementation of the React Native components this app uses.
// It lets the web version run without downloading any npm packages.
// (Expo projects use the full "react-native-web" library for the same job.)
import React from 'react';

const flatten = (s) => (Array.isArray(s) ? Object.assign({}, ...s.map(flatten)) : s || {});

function css(...styles) {
  const s = flatten(styles);
  const out = { ...s };
  for (const [short, a, b] of [
    ['paddingHorizontal', 'paddingLeft', 'paddingRight'], ['paddingVertical', 'paddingTop', 'paddingBottom'],
    ['marginHorizontal', 'marginLeft', 'marginRight'], ['marginVertical', 'marginTop', 'marginBottom'],
  ]) {
    if (out[short] !== undefined) { out[a] = out[a] ?? out[short]; out[b] = out[b] ?? out[short]; delete out[short]; }
  }
  // React DOM must not receive a shorthand together with its longhand.
  if (out.padding !== undefined) {
    const p = out.padding; delete out.padding;
    out.paddingTop = out.paddingTop ?? p; out.paddingBottom = out.paddingBottom ?? p;
    out.paddingLeft = out.paddingLeft ?? p; out.paddingRight = out.paddingRight ?? p;
  }
  if (typeof out.lineHeight === 'number') out.lineHeight = `${out.lineHeight}px`;
  return out;
}

const box = { display: 'flex', flexDirection: 'column', flexShrink: 0, minWidth: 0, minHeight: 0, boxSizing: 'border-box', borderStyle: 'solid', borderWidth: 0 };

export const StyleSheet = { create: (s) => s, flatten };
export const Platform = { OS: 'web', select: (o) => o.web ?? o.default };

export const View = ({ style, children }) => <div style={css(box, style)}>{children}</div>;
export const SafeAreaView = View;

const InText = React.createContext(false);
export const Text = ({ style, children }) => {
  const nested = React.useContext(InText);
  const Tag = nested ? 'span' : 'div';
  return (
    <InText.Provider value>
      <Tag style={css({ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }, style)}>{children}</Tag>
    </InText.Provider>
  );
};

export const ScrollView = ({ style, contentContainerStyle, children }) => (
  <div style={css(box, { flex: 1, overflowY: 'auto' }, style)}>
    <div style={css(box, { flexShrink: 0 }, contentContainerStyle)}>{children}</div>
  </div>
);

const INPUT_MODE = { 'number-pad': 'numeric', numeric: 'decimal', 'email-address': 'email', 'phone-pad': 'tel' };

export const TextInput = ({ style, value, onChangeText, onBlur, secureTextEntry, keyboardType, maxLength, placeholder, onSubmitEditing, accessibilityLabel, multiline }) => {
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <Tag
      style={css({ boxSizing: 'border-box', width: '100%', borderStyle: 'solid', fontFamily: 'inherit', resize: 'none', flexShrink: 0 }, style)}
      type={multiline ? undefined : secureTextEntry ? 'password' : 'text'}
      inputMode={INPUT_MODE[keyboardType] || 'text'}
      autoCapitalize="off" spellCheck={false}
      aria-label={accessibilityLabel} placeholder={placeholder} maxLength={maxLength} value={value}
      onBlur={onBlur}
      onChange={(e) => onChangeText && onChangeText(e.target.value)}
      onKeyDown={(e) => !multiline && e.key === 'Enter' && onSubmitEditing && onSubmitEditing()}
    />
  );
};

export const Switch = ({ value, onValueChange, accessibilityLabel }) => (
  <button type="button" role="switch" aria-checked={value} aria-label={accessibilityLabel}
    className={value ? 'switch on' : 'switch'} onClick={() => onValueChange(!value)}><span /></button>
);

export const FlatList = ({ data, renderItem, keyExtractor, ListHeaderComponent, ListEmptyComponent, contentContainerStyle, style, scrollEnabled = true }) => {
  const rows = (
    <>
      {ListHeaderComponent}
      {data.length ? data.map((item, index) => <React.Fragment key={keyExtractor(item, index)}>{renderItem({ item, index })}</React.Fragment>) : ListEmptyComponent}
    </>
  );
  return scrollEnabled
    ? <ScrollView style={style} contentContainerStyle={contentContainerStyle}>{rows}</ScrollView>
    : <View style={style}>{rows}</View>;
};

export const Pressable = ({ style, children, onPress, disabled, accessibilityState }) => (
  <button type="button" disabled={disabled} onClick={onPress} aria-pressed={accessibilityState?.selected}
    style={css(box, { alignItems: 'stretch', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', fontSize: 'inherit', textAlign: 'left' }, style)}>
    {children}
  </button>
);

export const ActivityIndicator = ({ color }) => <div className="spinner" style={{ borderTopColor: color }} role="progressbar" />;
