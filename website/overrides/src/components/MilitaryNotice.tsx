import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { Alert } from 'react-native';
import { MILITARY_NOTICE_KEY } from '../../../../src/components/MilitaryNotice';
import { t } from '@/i18n';

export { MILITARY_NOTICE_KEY } from '../../../../src/components/MilitaryNotice';

/** Same notice as in the app, in the website's dialog. */
export function MilitaryNotice() {
  useEffect(() => {
    AsyncStorage.getItem(MILITARY_NOTICE_KEY)
      .then((seen) => {
        if (seen) return;
        Alert.alert(t('warnings.notice_title'), t('warnings.notice_text'), [
          { text: t('warnings.notice_ok'), onPress: () => void AsyncStorage.setItem(MILITARY_NOTICE_KEY, '1').catch(() => {}) },
        ]);
      })
      .catch(() => {});
  }, []);
  return null;
}
