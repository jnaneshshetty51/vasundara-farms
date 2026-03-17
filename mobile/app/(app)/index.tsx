import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useState } from "react";
import { api } from "@/lib/trpc";
import { useResort } from "@/lib/resort";
import { LoadingScreen } from "@/components/LoadingScreen";
import { Colors } from "@/constants/colors";

function KPICard({
  label,
  value,
  sub,
  color = Colors.primary,
}: {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}) {
  return (
    <View style={[styles.kpiCard, { borderLeftColor: color }]}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={[styles.kpiValue, { color }]}>{value}</Text>
      {sub ? <Text style={styles.kpiSub}>{sub}</Text> : null}
    </View>
  );
}

export default function DashboardScreen() {
  const { resortSlug } = useResort();
  const [refreshing, setRefreshing] = useState(false);

  const { data: arrivals, refetch: refetchArrivals } =
    api.reservation.getArrivals.useQuery({});
  const { data: departures, refetch: refetchDepartures } =
    api.reservation.getDepartures.useQuery({});
  const { data: inHouse, refetch: refetchInHouse } =
    api.frontDesk.getInHouse.useQuery();

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchArrivals(), refetchDepartures(), refetchInHouse()]);
    setRefreshing(false);
  };

  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.hero}>
        <Text style={styles.heroDate}>{today}</Text>
        <Text style={styles.heroTitle}>Good{getGreeting()}, welcome back.</Text>
      </View>

      <Text style={styles.sectionTitle}>At a Glance</Text>
      <View style={styles.kpiGrid}>
        <KPICard
          label="Expected Arrivals"
          value={arrivals?.length ?? "—"}
          color={Colors.info}
        />
        <KPICard
          label="Expected Departures"
          value={departures?.length ?? "—"}
          color={Colors.warning}
        />
        <KPICard
          label="In-House Guests"
          value={inHouse?.length ?? "—"}
          color={Colors.success}
        />
      </View>

      {arrivals && arrivals.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Today's Arrivals</Text>
          <View style={styles.listCard}>
            {arrivals.slice(0, 5).map((r: any, i: number) => (
              <View
                key={r.id}
                style={[styles.listRow, i < arrivals.slice(0, 5).length - 1 && styles.listRowBorder]}
              >
                <View style={styles.listAvatar}>
                  <Text style={styles.listAvatarText}>
                    {r.guest?.name?.charAt(0) ?? "G"}
                  </Text>
                </View>
                <View style={styles.listBody}>
                  <Text style={styles.listPrimary}>{r.guest?.name ?? "Guest"}</Text>
                  <Text style={styles.listSecondary}>
                    {r.confirmationNo} · {r.rooms?.[0]?.roomType?.name ?? "Room"}
                  </Text>
                </View>
                <Text style={styles.listMeta}>
                  {r.rooms?.[0]?.adults ?? 1} adult
                  {(r.rooms?.[0]?.adults ?? 1) > 1 ? "s" : ""}
                </Text>
              </View>
            ))}
            {arrivals.length > 5 && (
              <Text style={styles.listMore}>+{arrivals.length - 5} more</Text>
            )}
          </View>
        </>
      )}

      {departures && departures.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Today's Departures</Text>
          <View style={styles.listCard}>
            {departures.slice(0, 5).map((r: any, i: number) => (
              <View
                key={r.id}
                style={[styles.listRow, i < departures.slice(0, 5).length - 1 && styles.listRowBorder]}
              >
                <View style={[styles.listAvatar, { backgroundColor: Colors.warning + "20" }]}>
                  <Text style={[styles.listAvatarText, { color: Colors.warning }]}>
                    {r.guest?.name?.charAt(0) ?? "G"}
                  </Text>
                </View>
                <View style={styles.listBody}>
                  <Text style={styles.listPrimary}>{r.guest?.name ?? "Guest"}</Text>
                  <Text style={styles.listSecondary}>
                    {r.confirmationNo} · {r.rooms?.[0]?.room?.number ?? "—"}
                  </Text>
                </View>
                <Text style={[styles.listMeta, { color: Colors.warning }]}>
                  Check-out
                </Text>
              </View>
            ))}
            {departures.length > 5 && (
              <Text style={styles.listMore}>+{departures.length - 5} more</Text>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return " morning";
  if (h < 17) return " afternoon";
  return " evening";
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  hero: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    padding: 20,
    gap: 4,
    marginBottom: 4,
  },
  heroDate: { fontSize: 13, color: "#c7d2fe" },
  heroTitle: { fontSize: 20, fontWeight: "700", color: "#fff" },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.text,
    marginTop: 8,
  },
  kpiGrid: { gap: 10 },
  kpiCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  kpiLabel: { fontSize: 13, color: Colors.textSecondary, marginBottom: 4 },
  kpiValue: { fontSize: 28, fontWeight: "700" },
  kpiSub: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  listCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  listRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  listAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary + "20",
    alignItems: "center",
    justifyContent: "center",
  },
  listAvatarText: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.primary,
  },
  listBody: { flex: 1 },
  listPrimary: { fontSize: 14, fontWeight: "600", color: Colors.text },
  listSecondary: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  listMeta: { fontSize: 12, color: Colors.textMuted },
  listMore: {
    textAlign: "center",
    padding: 12,
    fontSize: 13,
    color: Colors.primary,
    fontWeight: "600",
  },
});
