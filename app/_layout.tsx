import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, PermanentMarker_400Regular } from '@expo-google-fonts/permanent-marker';
import { ThemeProvider, useTheme } from '../src/theme/ThemeContext';
import { AppStoreProvider, useApp } from '../src/store/AppStore';
import { AuthProvider } from '../src/store/Auth';
import { ReminderSync } from '../src/components/ReminderSync';
import '../src/lib/gps';   // registers the GPS task, so it also works when Android restarts the app

function Root() {
  const { colors, isDark } = useTheme();
  const { ready } = useApp();
  const [fontsLoaded] = useFonts({ PermanentMarker_400Regular });

  if (!fontsLoaded || !ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.lime} />
      </View>
    );
  }

  return (
    <>
      <ReminderSync />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade_from_bottom' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="scan" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="insights" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="wrapped" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="login" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="auth-callback" options={{ animation: 'fade' }} />
        <Stack.Screen name="account-setup" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="friends" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="challenge/new" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="challenge/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="invite/[code]" options={{ animation: 'fade' }} />
        <Stack.Screen name="run" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="battle" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="badge" options={{ animation: 'fade' }} />
        <Stack.Screen name="post" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="premium" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <ThemeProvider>
      <AppStoreProvider>
        <AuthProvider>
          <Root />
        </AuthProvider>
      </AppStoreProvider>
    </ThemeProvider>
  );
}
