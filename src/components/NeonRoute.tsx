// Live route of a GPS run: a glowing line that grows as you move, with your avatar at the front. No map, no internet.
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';
import { GpsRun } from '../lib/gps';
import { MyAvatar } from './vybe';

const H = 260, PAD = 34, HEAD = 40;
const ALine = Animated.createAnimatedComponent(Line);

/** Route points → screen points, north up. Shows at least 60 metres, so the start does not jump around. */
export function fitRoute(points: { lat: number; lon: number }[], w: number, h: number) {
  const m = 111195, k = Math.cos((points[0].lat * Math.PI) / 180);
  const xs = points.map(p => (p.lon - points[0].lon) * m * k), ys = points.map(p => (points[0].lat - p.lat) * m);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const s = Math.min((w - 2 * PAD) / Math.max(60, x1 - x0), (h - 2 * PAD) / Math.max(60, y1 - y0));
  return xs.map((x, i) => ({ x: w / 2 + (x - (x0 + x1) / 2) * s, y: h / 2 + (ys[i] - (y0 + y1) / 2) * s }));
}

export function NeonRoute({ run }: { run: GpsRun }) {
  const [w, setW] = useState(0);
  const head = useRef(new Animated.ValueXY()).current;
  const placed = useRef(false);
  const pulse = useRef(new Animated.Value(0)).current;

  const pts = w && run.last ? fitRoute([...(run.path ?? []), run.last], w, H) : [];
  const end = pts[pts.length - 1], before = pts[pts.length - 2] ?? end;

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, []);
  useEffect(() => {
    if (!end) return;
    if (!placed.current) { head.setValue(end); placed.current = true; return; }
    const a = Animated.timing(head, { toValue: end, duration: 900, easing: Easing.linear, useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [end?.x, end?.y]);

  const line = pts.slice(0, -1).map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const grid = Array.from({ length: 14 }, (_, i) => `M${i * 32} 0V${H}M0 ${i * 32}H${w}`).join('');
  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)} accessibilityLabel="Your route so far"
      style={{ height: H, borderRadius: 24, overflow: 'hidden', backgroundColor: '#07070B', borderWidth: 1.5, borderColor: '#A855F7' }}>
      {w > 0 && (
        <Svg width={w} height={H} style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id="route" x1={0} y1={0} x2={w} y2={H} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#22D3EE" /><Stop offset="0.5" stopColor="#C8FF00" /><Stop offset="1" stopColor="#FF2E93" />
            </LinearGradient>
          </Defs>
          <Path d={grid} stroke="#A855F7" strokeOpacity={0.13} strokeWidth={1} />
          {end && [[16, 0.14], [9, 0.3], [4, 1]].map(([width, opacity]) => (
            <React.Fragment key={width}>
              <Polyline points={line} fill="none" stroke="url(#route)" strokeWidth={width} strokeOpacity={opacity} strokeLinecap="round" strokeLinejoin="round" />
              <ALine x1={before.x} y1={before.y} x2={head.x} y2={head.y} stroke="url(#route)" strokeWidth={width} strokeOpacity={opacity} strokeLinecap="round" />
            </React.Fragment>
          ))}
          {pts.length > 1 && <Circle cx={pts[0].x} cy={pts[0].y} r={6} fill="#07070B" stroke="#22D3EE" strokeWidth={3} />}
        </Svg>
      )}
      {end ? (
        <Animated.View style={{ position: 'absolute', left: -HEAD / 2, top: -HEAD / 2, transform: head.getTranslateTransform() }}>
          <Animated.View style={{ position: 'absolute', width: HEAD, height: HEAD, borderRadius: HEAD / 2, backgroundColor: '#C8FF00',
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2] }) }] }} />
          <MyAvatar size={HEAD} ring="#C8FF00" />
        </Animated.View>
      ) : (
        <Text style={{ color: '#22D3EE', fontWeight: '800', textAlign: 'center', marginTop: H / 2 - 24, paddingHorizontal: 30 }}>
          Looking for GPS. Step outside for a better signal.
        </Text>
      )}
    </View>
  );
}
