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
import { Colors } from "@/constants/colors";

const TYPE_ICON: Record<string, string> = {
  RESERVATION: "📋",
  HOUSEKEEPING: "🧹",
  MAINTENANCE: "🔧",
  FB: "🍽️",
  BILLING: "💰",
  GUEST: "👤",
  SYSTEM: "⚙️",
};

export default function NotificationsScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const utils = api.useUtils();

  const { data, isLoading, refetch } = api.notification.getUnread.useQuery();
  const markRead = api.notification.markRead.useMutation({
    onSuccess: () => utils.notification.getUnread.invalidate(),
  });
  const markAllRead = api.notification.markAllRead.useMutation({
    onSuccess: () => utils.notification.getUnread.invalidate(),
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const notifications = data ?? [];

  return (
    <View style={styles.container}>
      {notifications.length > 0 && (
        <View style={styles.topBar}>
          <Text style={styles.topBarCount}>
            {notifications.length} unread
          </Text>
          <Pressable onPress={() => markAllRead.mutate()}>
            <Text style={styles.markAllText}>Mark all read</Text>
          </Pressable>
        </View>
      )}

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item: any) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🔔</Text>
              <Text style={styles.emptyTitle}>All Caught Up</Text>
              <Text style={styles.emptyText}>
                You have no unread notifications.
              </Text>
            </View>
          }
          renderItem={({ item }: any) => {
            const icon = TYPE_ICON[item.type] ?? "📌";
            const timeAgo = formatTimeAgo(new Date(item.createdAt));
            return (
              <Pressable
                style={[styles.card, !item.isRead && styles.cardUnread]}
                onPress={() => {
                  if (!item.isRead) markRead.mutate({ id: item.id });
                }}
              >
                <View style={styles.iconWrap}>
                  <Text style={styles.icon}>{icon}</Text>
                </View>
                <View style={styles.body}>
                  <View style={styles.bodyHeader}>
                    <Text style={styles.title} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.time}>{timeAgo}</Text>
                  </View>
                  <Text style={styles.message} numberOfLines={2}>
                    {item.body}
                  </Text>
                </View>
                {!item.isRead && <View style={styles.unreadDot} />}
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

function formatTimeAgo(date: Date): string {
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  topBarCount: { fontSize: 14, color: Colors.textSecondary, fontWeight: "500" },
  markAllText: { fontSize: 14, color: Colors.primary, fontWeight: "600" },
  list: { padding: 12, gap: 8 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", paddingVertical: 60, gap: 8 },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { fontSize: 17, fontWeight: "600", color: Colors.text },
  emptyText: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: "center",
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  cardUnread: { borderLeftWidth: 3, borderLeftColor: Colors.primary },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary + "15",
    alignItems: "center",
    justifyContent: "center",
  },
  icon: { fontSize: 20 },
  body: { flex: 1, gap: 4 },
  bodyHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  title: { fontSize: 14, fontWeight: "700", color: Colors.text, flex: 1 },
  time: { fontSize: 12, color: Colors.textMuted, flexShrink: 0 },
  message: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    marginTop: 6,
    flexShrink: 0,
  },
});
