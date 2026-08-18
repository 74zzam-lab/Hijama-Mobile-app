import { Redirect } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { BootScreen } from '../src/components/BootScreen';

export default function Index() {
  const { ready, authed } = useAuth();

  if (!ready) {
    return <BootScreen label="جاري بدء التطبيق..." />;
  }

  if (authed) {
    return <Redirect href="/(tabs)/index" />;
  }

  return <Redirect href="/login" />;
}
