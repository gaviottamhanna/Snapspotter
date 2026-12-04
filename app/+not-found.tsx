import { Redirect } from 'expo-router';

/** Unknown addresses (for example inside the web preview's viewer) go to the start screen. */
export default function NotFound() {
  return <Redirect href="/" />;
}
