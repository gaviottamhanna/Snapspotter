import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

/** Opens the photo library and returns the chosen image URIs. */
export async function pickImages(multiple = true): Promise<string[]> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Photos access needed', 'Allow SnapSpotter to access your photos in Settings to upload images.');
    return [];
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: multiple,
    quality: 0.85,
  });
  return res.canceled ? [] : res.assets.map((a) => a.uri);
}
