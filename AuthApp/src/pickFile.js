// PHONE: opens the system document picker.
import * as DocumentPicker from 'expo-document-picker';

export async function pickFile() {
  const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: false });
  return result.canceled ? null : result.assets[0].name;
}
