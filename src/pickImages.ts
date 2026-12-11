import * as ImagePicker from 'expo-image-picker';
import { Alert, Platform } from 'react-native';
import { t } from './i18n';

/**
 * Access to choose photos. On Android the system photo picker needs no permission, and the app
 * does not ask for READ_MEDIA_IMAGES (Google Play's photo permissions policy). iOS still asks.
 */
export async function libraryAccess(): Promise<{ granted: boolean }> {
  if (Platform.OS === 'android') return { granted: true };
  return ImagePicker.requestMediaLibraryPermissionsAsync();
}

/** Opens the photo library and returns the chosen image URIs. */
export async function pickImages(multiple = true): Promise<string[]> {
  const perm = await libraryAccess();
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
