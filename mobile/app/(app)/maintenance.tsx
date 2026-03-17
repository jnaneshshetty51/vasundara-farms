import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useState } from "react";
import { api } from "@/lib/trpc";
import { StatusBadge } from "@/components/StatusBadge";
import { Colors } from "@/constants/colors";

type FilterPriority = "all" | "EMERGENCY" | "URGENT" | "NORMAL";

const FILTERS: { label: string; value: FilterPriority; color: string }[] = [
  { label: "All", value: "all", color: Colors.primary },
  { label: "Emergency", value: "EMERGENCY", color: Colors.danger },
  { label: "Urgent", value: "URGENT", color: Colors.warning },
  { label: "Normal", value: "NORMAL", color: Colors.success },
];

const PRIORITY_COLOR: Record<string, string> = {
  EMERGENCY: Colors.danger,
  URGENT: Colors.warning,
  NORMAL: Colors.success,
  SCHEDULED: Colors.info,
};

export default function MaintenanceScreen() {
  const [filter, setFilter] = useState<FilterPriority>("all");
  const [refreshing, setRefreshing] = useState(false);

  const { data, isLoading, refetch } = api.maintenance.listWorkOrders.useQuery({
    priority: filter === "all" ? undefined : filter,
    status: undefined,
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const updateStatus = api.maintenance.updateStatus.useMutation({
    onSuccess: () => refetch(),
  });

  const workOrders = data ?? [];

  return (
    <View style={styles.container}>
      {/* Priority filter chips */}
      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <Pressable
            key={f.value}
            style={[
              styles.chip,
              filter === f.value && { backgroundColor: f.color, borderColor: f.color },
            ]}
            onPress={() => setFilter(f.value)}
          >
            <Text
              style={[
                styles.chipText,
                filter === f.value && styles.chipTextActive,
              ]}
            >
              {f.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={workOrders}
          keyExtractor={(item: any) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🔧</Text>
              <Text style={styles.emptyTitle}>No Work Orders</Text>
              <Text style={styles.emptyText}>
                No active maintenance work orders found.
              </Text>
            </View>
          }
          renderItem={({ item }: any) => {
            const priorityColor = PRIORITY_COLOR[item.priority] ?? Colors.info;
            return (
              <View style={[styles.card, { borderLeftColor: priorityColor }]}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <View style={[styles.priorityTag, { backgroundColor: priorityColor + "20" }]}>
                      <Text style={[styles.priorityText, { color: priorityColor }]}>
                        {item.priority}
                      </Text>
                    </View>
                    {item.room && (
                      <Text style={styles.roomTag}>Room {item.room.number}</Text>
                    )}
                  </View>
                  <StatusBadge status={item.status} />
                </View>

                <Text style={styles.title}>{item.title}</Text>
                {item.description && (
                  <Text style={styles.description} numberOfLines={2}>
                    {item.description}
                  </Text>
                )}

                {item.assignedTo && (
                  <Text style={styles.assignee}>
                    Assigned: {item.assignedTo.name ?? "Staff"}
                  </Text>
                )}

                {/* Quick actions for assigned staff */}
                {item.status === "ASSIGNED" && (
                  <Pressable
                    style={[styles.actionBtn, { backgroundColor: Colors.info + "15" }]}
                    onPress={() =>
                      updateStatus.mutate({ workOrderId: item.id, status: "IN_PROGRESS" })
                    }
                  >
                    <Text style={[styles.actionText, { color: Colors.info }]}>
                      Start Work
                    </Text>
                  </Pressable>
                )}
                {item.status === "IN_PROGRESS" && (
                  <Pressable
                    style={[styles.actionBtn, { backgroundColor: Colors.success + "15" }]}
                    onPress={() =>
                      updateStatus.mutate({ id: item.id, status: "COMPLETED" })
                    }
                  >
                    <Text style={[styles.actionText, { color: Colors.success }]}>
                      Mark Completed
                    </Text>
                  </Pressable>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    padding: 12,
    backgroundColor: Colors.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipText: { fontSize: 13, fontWeight: "500", color: Colors.textSecondary },
  chipTextActive: { color: "#fff" },
  list: { padding: 12, gap: 10 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", paddingVertical: 60, gap: 8 },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { fontSize: 17, fontWeight: "600", color: Colors.text },
  emptyText: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    gap: 8,
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardHeaderLeft: { flexDirection: "row", gap: 6, alignItems: "center" },
  priorityTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  priorityText: { fontSize: 11, fontWeight: "700" },
  roomTag: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: "500",
  },
  title: { fontSize: 15, fontWeight: "700", color: Colors.text },
  description: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  assignee: { fontSize: 13, color: Colors.textMuted },
  actionBtn: {
    borderRadius: 8,
    padding: 10,
    alignItems: "center",
    marginTop: 4,
  },
  actionText: { fontSize: 14, fontWeight: "600" },
});
