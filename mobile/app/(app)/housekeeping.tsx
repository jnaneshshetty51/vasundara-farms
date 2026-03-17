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

type FilterStatus = "all" | "PENDING" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED";

const FILTERS: { label: string; value: FilterStatus }[] = [
  { label: "All", value: "all" },
  { label: "Pending", value: "PENDING" },
  { label: "Assigned", value: "ASSIGNED" },
  { label: "In Progress", value: "IN_PROGRESS" },
  { label: "Done", value: "COMPLETED" },
];

export default function HousekeepingScreen() {
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [refreshing, setRefreshing] = useState(false);

  const today = new Date();
  const { data, isLoading, refetch } = api.housekeeping.getTasks.useQuery({
    date: today,
    status: filter === "all" ? undefined : filter,
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const updateStatus = api.housekeeping.updateTaskStatus.useMutation({
    onSuccess: () => refetch(),
  });

  const tasks = data ?? [];

  return (
    <View style={styles.container}>
      {/* Filter chips */}
      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <Pressable
            key={f.value}
            style={[styles.chip, filter === f.value && styles.chipActive]}
            onPress={() => setFilter(f.value)}
          >
            <Text style={[styles.chipText, filter === f.value && styles.chipTextActive]}>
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
          data={tasks}
          keyExtractor={(item: any) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🧹</Text>
              <Text style={styles.emptyTitle}>No Tasks</Text>
              <Text style={styles.emptyText}>
                No housekeeping tasks found for today.
              </Text>
            </View>
          }
          renderItem={({ item }: any) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.roomNo}>Room {item.room?.number ?? "—"}</Text>
                  <Text style={styles.taskType}>
                    {item.type?.replace(/_/g, " ") ?? "Cleaning"}
                  </Text>
                </View>
                <StatusBadge status={item.status} />
              </View>

              {item.assignedTo && (
                <Text style={styles.assignee}>
                  Assigned to: {item.assignedTo.name ?? "Staff"}
                </Text>
              )}

              {item.notes && (
                <Text style={styles.notes}>{item.notes}</Text>
              )}

              {/* Quick actions */}
              {item.status === "ASSIGNED" && (
                <Pressable
                  style={[styles.actionBtn, { backgroundColor: Colors.info + "15" }]}
                  onPress={() =>
                    updateStatus.mutate({ taskId: item.id, status: "IN_PROGRESS" })
                  }
                >
                  <Text style={[styles.actionText, { color: Colors.info }]}>
                    Start Cleaning
                  </Text>
                </Pressable>
              )}
              {item.status === "IN_PROGRESS" && (
                <Pressable
                  style={[styles.actionBtn, { backgroundColor: Colors.success + "15" }]}
                  onPress={() =>
                    updateStatus.mutate({ taskId: item.id, status: "COMPLETED" })
                  }
                >
                  <Text style={[styles.actionText, { color: Colors.success }]}>
                    Mark Done
                  </Text>
                </Pressable>
              )}
            </View>
          )}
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
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: { fontSize: 13, fontWeight: "500", color: Colors.textSecondary },
  chipTextActive: { color: "#fff" },
  list: { padding: 12, gap: 10 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", paddingVertical: 60, gap: 8 },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { fontSize: 17, fontWeight: "600", color: Colors.text },
  emptyText: { fontSize: 14, color: Colors.textSecondary, textAlign: "center" },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    gap: 8,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  roomNo: { fontSize: 16, fontWeight: "700", color: Colors.text },
  taskType: { fontSize: 13, color: Colors.textSecondary, marginTop: 2, textTransform: "capitalize" },
  assignee: { fontSize: 13, color: Colors.textMuted },
  notes: {
    fontSize: 13,
    color: Colors.textSecondary,
    backgroundColor: Colors.background,
    borderRadius: 8,
    padding: 10,
    lineHeight: 18,
  },
  actionBtn: {
    borderRadius: 8,
    padding: 10,
    alignItems: "center",
    marginTop: 4,
  },
  actionText: { fontSize: 14, fontWeight: "600" },
});
