import React, { createContext, useContext, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

const RESORT_SLUG_KEY = "selected_resort_slug";

interface ResortContextValue {
  resortSlug: string | null;
  setResortSlug: (slug: string | null) => Promise<void>;
}

const ResortContext = createContext<ResortContextValue>({
  resortSlug: null,
  setResortSlug: async () => {},
});

export function ResortProvider({ children }: { children: React.ReactNode }) {
  const [resortSlug, setSlug] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(RESORT_SLUG_KEY).then((slug) => {
      setSlug(slug);
      setLoaded(true);
    });
  }, []);

  const setResortSlug = async (slug: string | null) => {
    setSlug(slug);
    if (slug) {
      await SecureStore.setItemAsync(RESORT_SLUG_KEY, slug);
    } else {
      await SecureStore.deleteItemAsync(RESORT_SLUG_KEY);
    }
  };

  if (!loaded) return null;

  return (
    <ResortContext.Provider value={{ resortSlug, setResortSlug }}>
      {children}
    </ResortContext.Provider>
  );
}

export function useResort() {
  return useContext(ResortContext);
}
