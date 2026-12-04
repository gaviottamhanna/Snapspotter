import { Redirect } from 'expo-router';
import { useStore } from '../src/store/AppStore';

export default function Index() {
  const { user } = useStore();
  if (!user) return <Redirect href="/signup" />;
  if (!user.verified) return <Redirect href="/verify" />;
  if (user.roles.length === 0) return <Redirect href="/role" />;
  return <Redirect href="/explore" />;
}
