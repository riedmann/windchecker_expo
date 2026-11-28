import { DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import LoginScreen from "@/components/LoginScreen";
import { AuthProvider, useAuth } from "@/lib/auth";
import { FavoritesProvider } from "@/lib/favorites";
import { SpotsProvider } from "@/lib/spots";
import { C } from "@/lib/theme";
import { UnitProvider } from "@/lib/units";

SplashScreen.preventAutoHideAsync();

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg } };

function Root() {
  const { ready } = useAuth();

  useEffect(() => {
    if (ready !== null) SplashScreen.hideAsync();
  }, [ready]);

  if (ready === null) return null;
  if (!ready) return <LoginScreen />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="spot/[id]/index" />
      <Stack.Screen name="spot/[id]/history" />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={theme}>
        <AuthProvider>
          <SpotsProvider>
            <FavoritesProvider>
              <UnitProvider>
                <Root />
              </UnitProvider>
            </FavoritesProvider>
          </SpotsProvider>
        </AuthProvider>
        <StatusBar style="dark" />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
