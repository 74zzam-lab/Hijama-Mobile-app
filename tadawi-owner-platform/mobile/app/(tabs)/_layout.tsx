import { Tabs } from 'expo-router';
import { Text } from 'react-native';

function TabIcon({ label, color }: { label: string; color: string }) {
  return <Text style={{ color, fontSize: 18 }}>{label}</Text>;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        tabBarActiveTintColor: '#1e3a5f',
        tabBarLabelStyle: { fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'الرئيسية',
          tabBarIcon: ({ color }) => <TabIcon label="⌂" color={color} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'التقارير',
          tabBarIcon: ({ color }) => <TabIcon label="▤" color={color} />,
        }}
      />
      <Tabs.Screen
        name="branches"
        options={{
          title: 'الفروع',
          tabBarIcon: ({ color }) => <TabIcon label="▣" color={color} />,
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'التنبيهات',
          tabBarIcon: ({ color }) => <TabIcon label="!" color={color} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'المزيد',
          tabBarIcon: ({ color }) => <TabIcon label="≡" color={color} />,
        }}
      />
    </Tabs>
  );
}
