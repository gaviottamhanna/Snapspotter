import { usePathname } from 'expo-router';
import { useWindowDimensions as useWindow } from 'react-native';
import { WIDE, pageWidth } from '../layout';

/** App screens size their photo tiles from the screen width; on a computer the page is narrower than the window. */
export default function useWindowDimensions() {
  const d = useWindow();
  const max = pageWidth(usePathname());
  return d.width >= WIDE && max ? { ...d, width: Math.min(d.width, max) } : d;
}
