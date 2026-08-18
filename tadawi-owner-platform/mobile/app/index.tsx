import { Redirect } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { ActivityIndicator, View } from 'react-native';

export default function Index() {
  const { ready, authed } = useAuth();
  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#1e3a5f" />
      </View>
    );
  }
  return authed ? <Redirect href="/(tabs)" /> : <Redirect href="/login" />;
}
