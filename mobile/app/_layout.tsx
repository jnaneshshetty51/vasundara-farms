import { ClerkProvider, useAuth } from "@clerk/clerk-expo";
import * as SecureStore from "expo-secure-store";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect, useRef } from "react";
import { StatusBar } from "expo-status-bar";
import { api, createTRPCClient } from "@/lib/trpc";
import { ResortProvider, useResort } from "@/lib/resort";

const tokenCache = {
  async getToken(key: string) {
    return SecureStore.getItemAsync(key);
  },
  async saveToken(key: string, value: string) {
    return SecureStore.setItemAsync(key, value);
  },
  async clearToken(key: string) {
    return SecureStore.deleteItemAsync(key);
  },
};

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!;

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { resortSlug } = useResort();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded) return;
    const inAuth = segments[0] === "(auth)";
    const inResortSelect = segments[0] === "resort-select";

    if (!isSignedIn) {
      if (!inAuth) router.replace("/(auth)/sign-in");
      return;
    }
    if (!resortSlug) {
      if (!inResortSelect) router.replace("/resort-select");
      return;
    }
    if (inAuth || inResortSelect) {
      router.replace("/(app)");
    }
  }, [isLoaded, isSignedIn, resortSlug, segments]);

  return <>{children}</>;
}

function TRPCWrapper({ children }: { children: React.ReactNode }) {
  const { getToken } = useAuth();
  const { resortSlug } = useResort();
  const queryClient = useRef(new QueryClient()).current;
  const trpcClient = useRef(
    createTRPCClient(
      () => getToken(),
      () => resortSlug
    )
  ).current;

  return (
    <api.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </api.Provider>
  );
}

export default function RootLayout() {
  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <ResortProvider>
        <TRPCWrapper>
          <StatusBar style="dark" />
          <AuthGuard>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="resort-select" />
              <Stack.Screen name="(app)" />
            </Stack>
          </AuthGuard>
        </TRPCWrapper>
      </ResortProvider>
    </ClerkProvider>
  );
}
