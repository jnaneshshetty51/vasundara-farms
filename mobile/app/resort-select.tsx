import { useAuth } from "@clerk/clerk-expo";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useResort } from "@/lib/resort";
import { api } from "@/lib/trpc";
import { LoadingScreen } from "@/components/LoadingScreen";
import { Colors } from "@/constants/colors";

export default function ResortSelectScreen() {
  const { signOut } = useAuth();
  const { setResortSlug } = useResort();
  const { data: staffEntries, isLoading } = api.resort.getMyResorts.useQuery();

  if (isLoading) return <LoadingScreen label="Loading your resorts…" />;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Select Resort</Text>
        <Text style={styles.subtitle}>
          Choose the property you want to manage
        </Text>
      </View>

      {!staffEntries || staffEntries.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>🏨</Text>
          <Text style={styles.emptyTitle}>No Resorts Found</Text>
          <Text style={styles.emptyText}>
            You are not assigned to any resort. Contact your administrator.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {staffEntries.map((entry: any) => {
            const resort = entry.resort;
            return (
              <Pressable
                key={resort.id}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                onPress={() => setResortSlug(resort.slug)}
              >
                <View style={styles.cardIcon}>
                  <Text style={styles.cardIconText}>
                    {resort.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardName}>{resort.name}</Text>
                  <Text style={styles.cardRole}>
                    {entry.role?.replace(/_/g, " ") ?? "Staff"}
                  </Text>
                  <Text style={styles.cardMeta}>
                    {resort.currency} · Check-in {resort.checkInTime ?? "14:00"}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <Pressable style={styles.signOut} onPress={() => signOut()}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 24, gap: 24, paddingBottom: 48 },
  header: { gap: 6, paddingTop: 60 },
  title: { fontSize: 28, fontWeight: "700", color: Colors.text },
  subtitle: { fontSize: 15, color: Colors.textSecondary },
  empty: { alignItems: "center", gap: 12, paddingVertical: 48 },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: Colors.text },
  emptyText: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  list: { gap: 12 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  cardPressed: { opacity: 0.85 },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  cardIconText: { fontSize: 22, fontWeight: "700", color: "#fff" },
  cardBody: { flex: 1, gap: 2 },
  cardName: { fontSize: 16, fontWeight: "700", color: Colors.text },
  cardRole: {
    fontSize: 13,
    fontWeight: "500",
    color: Colors.primary,
    textTransform: "capitalize",
  },
  cardMeta: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  chevron: { fontSize: 22, color: Colors.textMuted, lineHeight: 24 },
  signOut: { alignItems: "center", paddingVertical: 12 },
  signOutText: { fontSize: 14, color: Colors.danger, fontWeight: "600" },
});
