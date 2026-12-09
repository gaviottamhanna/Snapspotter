import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import { t } from './i18n';

/** Opens the photo library and returns the chosen image URIs. */
export async function pickImages(multiple = true): Promise<string[]> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(t('photos_permission.title'), t('photos_permission.text'));
    return [];
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? 0 : 1, // 0 = as many as you like
    orderedSelection: multiple,
    quality: 0.85,
  });
  return res.canceled ? [] : res.assets.map((a) => a.uri);
}
