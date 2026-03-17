import { StyleSheet, Text, View } from "react-native";
import { Colors } from "@/constants/colors";

type Status =
  | "AVAILABLE"
  | "OCCUPIED"
  | "DIRTY"
  | "CLEANING"
  | "MAINTENANCE"
  | "OUT_OF_ORDER"
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "CHECKED_OUT"
  | "CANCELLED"
  | "REPORTED"
  | "ASSIGNED";

const STATUS_MAP: Record<Status, { color: string; label: string }> = {
  AVAILABLE: { color: Colors.available, label: "Available" },
  OCCUPIED: { color: Colors.occupied, label: "Occupied" },
  DIRTY: { color: Colors.dirty, label: "Dirty" },
  CLEANING: { color: Colors.cleaning, label: "Cleaning" },
  MAINTENANCE: { color: Colors.maintenance, label: "Maintenance" },
  OUT_OF_ORDER: { color: Colors.outOfOrder, label: "Out of Order" },
  PENDING: { color: Colors.warning, label: "Pending" },
  IN_PROGRESS: { color: Colors.info, label: "In Progress" },
  COMPLETED: { color: Colors.success, label: "Completed" },
  CONFIRMED: { color: Colors.success, label: "Confirmed" },
  CHECKED_IN: { color: Colors.primary, label: "Checked In" },
  CHECKED_OUT: { color: Colors.textSecondary, label: "Checked Out" },
  CANCELLED: { color: Colors.danger, label: "Cancelled" },
  REPORTED: { color: Colors.warning, label: "Reported" },
  ASSIGNED: { color: Colors.info, label: "Assigned" },
};

export function StatusBadge({ status }: { status: Status | string }) {
  const config = STATUS_MAP[status as Status] ?? { color: Colors.textMuted, label: status };
  return (
    <View style={[styles.badge, { backgroundColor: config.color + "20" }]}>
      <View style={[styles.dot, { backgroundColor: config.color }]} />
      <Text style={[styles.label, { color: config.color }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
  },
});
