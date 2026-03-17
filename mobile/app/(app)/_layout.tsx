import { Tabs } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@clerk/clerk-expo";
import { useResort } from "@/lib/resort";
import { Colors } from "@/constants/colors";

function TabBar({ state, descriptors, navigation }: any) {
  return (
    <View style={styles.tabBar}>
      {state.routes.map((route: any, index: number) => {
        const { options } = descriptors[route.key];
        const label = options.title ?? route.name;
        const isFocused = state.index === index;

        const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
          index: isFocused ? "grid" : "grid-outline",
          rooms: isFocused ? "business" : "business-outline",
          reservations: isFocused ? "calendar" : "calendar-outline",
          housekeeping: isFocused ? "bed" : "bed-outline",
          maintenance: isFocused ? "construct" : "construct-outline",
          notifications: isFocused ? "notifications" : "notifications-outline",
        };
        const icon = iconMap[route.name] ?? "ellipse-outline";

        return (
          <Pressable
            key={route.key}
            style={styles.tabItem}
            onPress={() => navigation.navigate(route.name)}
          >
            <Ionicons
              name={icon}
              size={22}
              color={isFocused ? Colors.tabActive : Colors.tabInactive}
            />
            <Text
              style={[
                styles.tabLabel,
                isFocused ? styles.tabLabelActive : styles.tabLabelInactive,
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function AppLayout() {
  const { signOut } = useAuth();
  const { setResortSlug, resortSlug } = useResort();

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerStyle: styles.header,
        headerTitleStyle: styles.headerTitle,
        headerRight: () => (
          <Pressable
            style={styles.headerRight}
            onPress={async () => {
              await setResortSlug(null);
            }}
          >
            <Ionicons name="swap-horizontal-outline" size={20} color={Colors.primary} />
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Dashboard" }} />
      <Tabs.Screen name="rooms" options={{ title: "Rooms" }} />
      <Tabs.Screen name="reservations" options={{ title: "Reservations" }} />
      <Tabs.Screen name="housekeeping" options={{ title: "Housekeeping" }} />
      <Tabs.Screen name="maintenance" options={{ title: "Maintenance" }} />
      <Tabs.Screen name="notifications" options={{ title: "Notifications" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: "row",
    backgroundColor: Colors.tabBar,
    borderTopWidth: 1,
    borderTopColor: Colors.tabBarBorder,
    paddingBottom: 20,
    paddingTop: 10,
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  tabLabel: { fontSize: 11, fontWeight: "500" },
  tabLabelActive: { color: Colors.tabActive },
  tabLabelInactive: { color: Colors.tabInactive },
  header: { backgroundColor: Colors.card },
  headerTitle: { fontSize: 17, fontWeight: "700", color: Colors.text },
  headerRight: { marginRight: 16, padding: 4 },
});
