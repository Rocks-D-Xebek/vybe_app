// Profile card: connect watches and other health apps through Health Connect.
import React, { useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useApp } from '../store/AppStore';
import { Choice } from './ui';
import { connectHealth, manageHealth, readHealth } from '../lib/health';

export function HealthCard() {
  const { colors } = useTheme();
  const app = useApp();
  const [busy, setBusy] = useState(false);

  async function run(connect: boolean) {
    setBusy(true);
    try {
      if (connect && !(await connectHealth())) { Alert.alert('Nothing connected', 'You did not allow any data. You can change this in Health Connect.'); }
      else {
        const h = await readHealth(app.profile.currentWeightKg);
        app.set('healthConnected', true);
        app.importHealth(h);
        const found = Object.keys(h.steps).length + h.workouts.length + Object.keys(h.sleep).length + h.weights.length;
        Alert.alert(found ? 'Health data updated ✓' : 'Connected, but empty', found ? 'VYBE now shows the last 7 days.'
          : 'Open your watch or fitness app and switch on sharing with Health Connect there. Then tap Update now.');
      }
    } catch (e: any) { Alert.alert('Could not connect', e?.message ?? 'Try again'); }
    setBusy(false);
  }
  const ask = () => Alert.alert('Connect health apps?',
    'VYBE will read your steps, workouts, sleep and weight. It never changes them. If you are signed in, they are part of your private VYBE backup. Mr. Vyb can use your sleep and weight when you ask him something.',
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Continue', onPress: () => run(true) }]);
  const disconnect = () => Alert.alert('Disconnect health apps?', 'VYBE stops reading new data. What is already in VYBE stays.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Disconnect', style: 'destructive', onPress: () => { app.set('healthConnected', false); manageHealth(); } }]);

  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 16 }}>
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: '900', marginBottom: 6 }}>Health apps</Text>
      <Text style={{ color: colors.sub, fontSize: 13, lineHeight: 19, marginBottom: 12 }}>
        {app.healthConnected ? 'Connected. Steps, workouts, sleep and weight update when you open VYBE.'
          : 'Bring in steps, workouts, sleep and weight from watches and apps that share with Health Connect.'}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, opacity: busy ? 0.5 : 1 }}>
        {app.healthConnected ? (
          <>
            <Choice flex label={busy ? 'Updating…' : 'Update now'} selected onPress={() => !busy && run(false)} />
            <Choice flex label="Disconnect" onPress={disconnect} />
          </>
        ) : <Choice flex label={busy ? 'Connecting…' : 'Connect health apps'} selected onPress={() => !busy && ask()} />}
      </View>
    </View>
  );
}
