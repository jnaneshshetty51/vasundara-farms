import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Colors } from "@/constants/colors";

export function LoadingScreen({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={Colors.primary} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  label: {
    fontSize: 15,
    color: Colors.textSecondary,
  },
});
