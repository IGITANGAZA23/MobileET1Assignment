// PHONE (Android / iOS) version.
// SecureStore = encrypted (Keychain / Keystore) -> secrets such as the refresh token.
// AsyncStorage = plain key-value storage      -> harmless preferences only.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

export const secure = {
  label: 'SecureStore (encrypted)',
  get: (key) => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value),
  remove: (key) => SecureStore.deleteItemAsync(key),
};

export const prefs = {
  label: 'AsyncStorage (not encrypted)',
  get: (key) => AsyncStorage.getItem(key),
  set: (key, value) => AsyncStorage.setItem(key, value),
  remove: (key) => AsyncStorage.removeItem(key),
};
