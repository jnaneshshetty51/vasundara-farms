import React, { useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/lib/trpc";
import { Colors } from "@/constants/colors";
import { StatusBadge } from "@/components/StatusBadge";

type ResStatus = "CONFIRMED" | "CHECKED_IN" | "CHECKED_OUT" | "CANCELLED" | "NO_SHOW";

const STATUS_FILTERS: { label: string; value: ResStatus | undefined }[] = [
  { label: "All", value: undefined },
  { label: "Confirmed", value: "CONFIRMED" },
  { label: "In-House", value: "CHECKED_IN" },
  { label: "Checked Out", value: "CHECKED_OUT" },
  { label: "Cancelled", value: "CANCELLED" },
  { label: "No-Show", value: "NO_SHOW" },
];

function formatDate(d: Date | string) {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function ReservationsScreen() {
  const [status, setStatus] = useState<ResStatus | undefined>(undefined);
  const [search, setSearch] = useState("");

  const { data, isLoading, refetch } = api.reservation.list.useQuery({
    status: status ? [status] : undefined,
    search: search || undefined,
    limit: 50,
  });

  const reservations = data?.items ?? [];

  const renderItem = ({ item }: { item: any }) => {
    const guest = item.guest;
    const guestName = guest ? `${guest.firstName} ${guest.lastName}` : "Unknown";
    const firstRoom = item.reservationRooms?.[0];
    const checkIn = firstRoom?.checkInDate;
    const checkOut = firstRoom?.checkOutDate;
    const roomType = firstRoom?.roomType?.name ?? firstRoom?.room?.number ?? "—";

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{guestName.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.cardInfo}>
            <Text style={styles.guestName}>{guestName}</Text>
            <Text style={styles.confNo}>#{item.confirmationNo}</Text>
          </View>
          <StatusBadge status={item.status} />
        </View>

        <View style={styles.separator} />

        <View style={styles.detailsRow}>
          <View style={styles.detailItem}>
            <Ionicons name="log-in-outline" size={13} color={Colors.textSecondary} />
            <Text style={styles.detailLabel}>Check-in</Text>
            <Text style={styles.detailValue}>{checkIn ? formatDate(checkIn) : "—"}</Text>
          </View>
          <View style={styles.detailDivider} />
          <View style={styles.detailItem}>
            <Ionicons name="log-out-outline" size={13} color={Colors.textSecondary} />
            <Text style={styles.detailLabel}>Check-out</Text>
            <Text style={styles.detailValue}>{checkOut ? formatDate(checkOut) : "—"}</Text>
          </View>
          <View style={styles.detailDivider} />
          <View style={styles.detailItem}>
            <Ionicons name="bed-outline" size={13} color={Colors.textSecondary} />
            <Text style={styles.detailLabel}>Room</Text>
            <Text style={styles.detailValue}>{roomType}</Text>
          </View>
        </View>

        {item.totalAmount != null && (
          <View style={styles.amountRow}>
            <Text style={styles.amountLabel}>Total</Text>
            <Text style={styles.amountValue}>
              ₹{Number(item.totalAmount).toLocaleString()}
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Search */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={16} color={Colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search guest or confirmation no…"
          placeholderTextColor={Colors.textSecondary}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
        {search !== "" && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={16} color={Colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Status filter chips */}
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={STATUS_FILTERS}
        keyExtractor={(item) => item.label}
        style={styles.filterList}
        contentContainerStyle={styles.filterContent}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.filterChip, status === item.value && styles.filterChipActive]}
            onPress={() => setStatus(item.value)}
          >
            <Text style={[styles.filterText, status === item.value && styles.filterTextActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* Count */}
      <Text style={styles.countText}>
        {reservations.length} reservation{reservations.length !== 1 ? "s" : ""}
      </Text>

      {/* List */}
      <FlatList
        data={reservations}
        keyExtractor={(item: any) => item.id}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={Colors.primary} />
        }
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          !isLoading ? (
            <View style={styles.empty}>
              <Ionicons name="calendar-outline" size={48} color={Colors.textSecondary} />
              <Text style={styles.emptyText}>No reservations found</Text>
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    margin: 16,
    marginBottom: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: Colors.text },
  filterList: { flexGrow: 0 },
  filterContent: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { fontSize: 13, color: Colors.textSecondary, fontWeight: "500" },
  filterTextActive: { color: "#fff" },
  countText: {
    paddingHorizontal: 16,
    paddingBottom: 4,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  listContent: { padding: 16, paddingTop: 8, gap: 10 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontWeight: "700", color: Colors.primary },
  cardInfo: { flex: 1 },
  guestName: { fontSize: 14, fontWeight: "600", color: Colors.text },
  confNo: { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  separator: { height: 1, backgroundColor: Colors.border, marginVertical: 10 },
  detailsRow: { flexDirection: "row", alignItems: "center" },
  detailItem: { flex: 1, alignItems: "center", gap: 2 },
  detailDivider: { width: 1, height: 32, backgroundColor: Colors.border },
  detailLabel: { fontSize: 10, color: Colors.textSecondary, marginTop: 2 },
  detailValue: { fontSize: 12, fontWeight: "600", color: Colors.text, textAlign: "center" },
  amountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  amountLabel: { fontSize: 12, color: Colors.textSecondary },
  amountValue: { fontSize: 14, fontWeight: "700", color: Colors.primary },
  empty: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 15, color: Colors.textSecondary },
});
