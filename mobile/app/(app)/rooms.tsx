import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/lib/trpc";
import { Colors } from "@/constants/colors";
import { StatusBadge } from "@/components/StatusBadge";

type RoomStatus = "AVAILABLE" | "OCCUPIED" | "DIRTY" | "CLEANING" | "INSPECTING" | "MAINTENANCE" | "OUT_OF_ORDER";

const STATUS_FILTERS: { label: string; value: RoomStatus | undefined }[] = [
  { label: "All", value: undefined },
  { label: "Available", value: "AVAILABLE" },
  { label: "Occupied", value: "OCCUPIED" },
  { label: "Dirty", value: "DIRTY" },
  { label: "Cleaning", value: "CLEANING" },
  { label: "Maintenance", value: "MAINTENANCE" },
];

export default function RoomsScreen() {
  const [selectedStatus, setSelectedStatus] = useState<RoomStatus | undefined>(undefined);
  const [search, setSearch] = useState("");

  const { data: rooms = [], isLoading, refetch } = api.room.list.useQuery(
    selectedStatus ? { status: selectedStatus } : undefined
  );

  const filtered = rooms.filter(
    (r: any) =>
      search === "" ||
      r.number.toLowerCase().includes(search.toLowerCase()) ||
      r.roomType?.name?.toLowerCase().includes(search.toLowerCase())
  );

  const renderRoom = ({ item }: { item: any }) => {
    const guest = item.reservationRooms?.[0]?.reservation?.guest;
    const hkTask = item.housekeepingTasks?.[0];
    const guestName = guest ? `${guest.firstName} ${guest.lastName}` : null;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.roomNumberBadge}>
            <Text style={styles.roomNumberText}>{item.number}</Text>
          </View>
          <View style={styles.cardInfo}>
            <Text style={styles.roomTypeName}>{item.roomType?.name ?? "—"}</Text>
            {item.building && (
              <Text style={styles.roomBuilding}>{item.building.name}</Text>
            )}
          </View>
          <StatusBadge status={item.status} />
        </View>

        {guestName && (
          <View style={styles.guestRow}>
            <Ionicons name="person-outline" size={13} color={Colors.textSecondary} />
            <Text style={styles.guestName}>{guestName}</Text>
          </View>
        )}

        {hkTask && (
          <View style={styles.hkRow}>
            <Ionicons name="brush-outline" size={13} color={Colors.textSecondary} />
            <Text style={styles.hkText}>
              HK: {hkTask.type.replace(/_/g, " ")} — {hkTask.status}
            </Text>
          </View>
        )}

        {(item.isDND || item.isMUR) && (
          <View style={styles.flagRow}>
            {item.isDND && (
              <View style={styles.flagBadge}>
                <Text style={styles.flagText}>DND</Text>
              </View>
            )}
            {item.isMUR && (
              <View style={[styles.flagBadge, { backgroundColor: "#fef3c7" }]}>
                <Text style={[styles.flagText, { color: "#b45309" }]}>MUR</Text>
              </View>
            )}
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
          placeholder="Search room number or type…"
          placeholderTextColor={Colors.textSecondary}
          value={search}
          onChangeText={setSearch}
        />
        {search !== "" && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={16} color={Colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Status filters */}
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={STATUS_FILTERS}
        keyExtractor={(item) => item.label}
        style={styles.filterList}
        contentContainerStyle={styles.filterContent}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[
              styles.filterChip,
              selectedStatus === item.value && styles.filterChipActive,
            ]}
            onPress={() => setSelectedStatus(item.value)}
          >
            <Text
              style={[
                styles.filterText,
                selectedStatus === item.value && styles.filterTextActive,
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* Room list */}
      <FlatList
        data={filtered}
        keyExtractor={(item: any) => item.id}
        renderItem={renderRoom}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={Colors.primary} />
        }
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="bed-outline" size={48} color={Colors.textSecondary} />
            <Text style={styles.emptyText}>No rooms found</Text>
          </View>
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
  filterChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterText: { fontSize: 13, color: Colors.textSecondary, fontWeight: "500" },
  filterTextActive: { color: "#fff" },
  listContent: { padding: 16, gap: 10 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  roomNumberBadge: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  roomNumberText: { fontSize: 16, fontWeight: "700", color: Colors.primary },
  cardInfo: { flex: 1 },
  roomTypeName: { fontSize: 14, fontWeight: "600", color: Colors.text },
  roomBuilding: { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  guestRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
  guestName: { fontSize: 13, color: Colors.text },
  hkRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
  hkText: { fontSize: 12, color: Colors.textSecondary },
  flagRow: { flexDirection: "row", gap: 6, marginTop: 8 },
  flagBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "#fee2e2",
  },
  flagText: { fontSize: 11, fontWeight: "600", color: "#dc2626" },
  empty: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 15, color: Colors.textSecondary },
});
