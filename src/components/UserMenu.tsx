// "⋯" next to another person: report, block or unfriend them.
import React, { useState } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { blockUser, reportUser, REPORT_REASONS } from '../lib/social';
import { reportPost, POST_REASONS } from '../lib/feed';
import { Sheet, Choice } from './ui';

export function UserMenu({ id, name, post, onChanged, onUnfriend }: {
  id: string; name: string; post?: string; onChanged: () => void; onUnfriend?: () => Promise<void>;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const close = () => { setOpen(false); setReporting(false); };

  async function run(fn: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true);
    try { await fn(); close(); Alert.alert(done); onChanged(); }
    catch (e: any) { Alert.alert('That did not work', e?.message ?? 'Try again'); }
    setBusy(false);
  }

  const Row = ({ icon, label, hint, color, onPress }: { icon: any; label: string; hint: string; color: string; onPress: () => void }) => (
    <Pressable onPress={onPress} disabled={busy} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, opacity: busy ? 0.5 : 1 }}>
      <Ionicons name={icon} size={22} color={color} />
      <View style={{ flex: 1 }}>
        <Text style={{ color, fontWeight: '800', fontSize: 16 }}>{label}</Text>
        <Text style={{ color: colors.sub, fontSize: 12 }}>{hint}</Text>
      </View>
    </Pressable>
  );

  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={10} accessibilityLabel={`Options for ${name}`} style={{ padding: 4 }}>
        <Ionicons name="ellipsis-vertical" size={18} color={colors.sub} />
      </Pressable>
      <Sheet visible={open} onClose={close} title={reporting ? (post ? 'Report photo' : `Report ${name}`) : name}>
        {reporting ? (
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.sub, marginBottom: 4 }}>What's wrong? Our team reviews every report. {name} is not told.</Text>
            {(post ? POST_REASONS : REPORT_REASONS).map(r => <Choice key={r.key} label={r.label} onPress={() => run(() => post ? reportPost(post, r.key) : reportUser(id, r.key), 'Thanks, report sent')} />)}
          </View>
        ) : (
          <View>
            {onUnfriend && <Row icon="person-remove-outline" label="Remove friend" hint="You can add each other again later" color={colors.text}
              onPress={() => run(onUnfriend, 'Friend removed')} />}
            <Row icon="flag-outline" label={post ? 'Report photo' : 'Report'} hint="Tell the VYBE team about a problem" color={colors.text} onPress={() => setReporting(true)} />
            <Row icon="ban-outline" label="Block" hint="You won't see each other, and duels between you end" color={colors.danger}
              onPress={() => run(() => blockUser(id), `${name} is blocked`)} />
          </View>
        )}
      </Sheet>
    </>
  );
}
