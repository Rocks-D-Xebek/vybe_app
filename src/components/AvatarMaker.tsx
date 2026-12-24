// Cuts an avatar out of the graffiti banner: drag the picture until your face is in the circle.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, PanResponder, Alert } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { uploadAvatar } from '../lib/avatar';
import { Sheet } from './ui';
import { GradientButton } from './GradientButton';

const VIEW = 240;
const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));

export function AvatarMaker({ uri, me, onClose, onSave }: {
  uri: string | null; me: string; onClose: () => void; onSave: (avatar: string) => Promise<void>;
}) {
  const { colors } = useTheme();
  const [pic, setPic] = useState<{ w: number; h: number } | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });   // top left of the square, in picture pixels
  const [busy, setBusy] = useState(false);
  const side = pic ? Math.min(pic.w, pic.h) * 0.72 : 1;
  const scale = VIEW / side;

  useEffect(() => {
    setPic(null);
    if (!uri) return;
    Image.getSize(uri, (w, h) => {
      const s = Math.min(w, h) * 0.72;
      setPic({ w, h });
      setPos({ x: clamp(w * 0.75 - s / 2, w - s), y: h * 0.02 });   // the AI draws the person on the right
    }, () => { Alert.alert('Picture not found', 'Make a new graffiti selfie first.'); onClose(); });
  }, [uri]);

  // The drag handler is made once, so it reads the latest values from here
  const now = useRef({ pic, pos, side, scale, start: pos });
  now.current = { ...now.current, pic, pos, side, scale };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { now.current.start = now.current.pos; },
    onPanResponderMove: (_e, g) => {
      const { pic, start, side, scale } = now.current;
      if (pic) setPos({ x: clamp(start.x - g.dx / scale, pic.w - side), y: clamp(start.y - g.dy / scale, pic.h - side) });
    },
  })).current;

  async function save() {
    if (!uri || !pic) return;
    setBusy(true);
    try {
      const s = Math.floor(side);
      await onSave(await uploadAvatar(me, uri, { originX: Math.floor(pos.x), originY: Math.floor(pos.y), width: s, height: s }));
      onClose();
    } catch (e: any) { Alert.alert('Avatar not saved', e?.message ?? 'Check your internet and try again.'); }
    setBusy(false);
  }

  return (
    <Sheet visible={!!uri} onClose={onClose} title="Your AI avatar">
      <View style={{ alignItems: 'center', gap: 14 }}>
        <View {...pan.panHandlers} accessibilityLabel="Drag to move your avatar picture"
          style={{ width: VIEW, height: VIEW, borderRadius: VIEW / 2, overflow: 'hidden', borderWidth: 3, borderColor: colors.lime, backgroundColor: '#07070B' }}>
          {uri && pic && <Image source={{ uri }} style={{ position: 'absolute', left: -pos.x * scale - 3, top: -pos.y * scale - 3, width: pic.w * scale, height: pic.h * scale }} />}
        </View>
        <Text style={{ color: colors.sub, textAlign: 'center' }}>Drag the picture until your face is in the circle.</Text>
      </View>
      <View style={{ marginTop: 14, gap: 10 }}>
        <GradientButton title="Use as my avatar" icon="checkmark" variant="neon" busy={busy} onPress={save} />
        <Text style={{ color: colors.sub, fontSize: 12, textAlign: 'center' }}>Other VYBE users will see it next to your name. You can change or remove it any time.</Text>
      </View>
    </Sheet>
  );
}
