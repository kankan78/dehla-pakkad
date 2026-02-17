import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, ImageBackground, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CardView, CardBack } from './src/ui/CardView';
import { Hud } from './src/ui/Hud';
import { GameState, botMoveIfNeeded, deal, legalCards, newGame, playCard } from './src/game/engine';
import { PlayerId } from './src/game/types';

const BG = require('./assets/table_bg.png');

function delay(ms: number) { return new Promise(res => setTimeout(res, ms)); }

export default function App() {
  const [state, setState] = useState<GameState>(() => newGame());
  const [autoBots, setAutoBots] = useState(true);

  // Simple "card drop" pulse animation whenever trick updates
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 120, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [state.trick.length, state.trickNo]);

  // bot loop
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!autoBots) return;
      if (state.phase !== 'play') return;
      // Let bots act one by one (so animations feel readable)
      if (state.toAct !== 0) {
        await delay(450);
        if (cancelled) return;
        const step = botMoveIfNeeded(state);
        if (step.didMove) setState(step.state);
      }
    })();
    return () => { cancelled = true; };
  }, [state, autoBots]);

  const youLegal = useMemo(() => legalCards(state.hands[0], state.leadSuit).map(c=>c.id), [state.hands[0], state.leadSuit]);

  const onDeal = () => setState(s => deal(s));
  const onReset = () => setState(newGame());

  const play = (pid: PlayerId, cardId: string) => setState(s => playCard(s, pid, cardId));

  return (
    <ImageBackground source={BG} style={styles.bg} resizeMode="cover">
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />

        <Hud trump={state.trump} tens0={state.tensTaken[0]} tens1={state.tensTaken[1]} trickNo={state.trickNo} message={state.message} />

        {/* Controls */}
        <View style={styles.controls}>
          <Pressable style={styles.btn} onPress={onDeal}>
            <Text style={styles.btnTxt}>Deal</Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={onReset}>
            <Text style={styles.btnTxt}>Reset</Text>
          </Pressable>
          <Pressable style={[styles.btn, autoBots ? styles.btnOn : styles.btnOff]} onPress={() => setAutoBots(v => !v)}>
            <Text style={styles.btnTxt}>{autoBots ? 'Bots: ON' : 'Bots: OFF'}</Text>
          </Pressable>
        </View>

        {/* Top player (partner bot) */}
        <View style={[styles.playerRow, styles.top]}>
          <Text style={styles.playerLabel}>Bot-Top (Partner) • Cards: {state.hands[2].length}</Text>
          <View style={styles.fanned}>
            {state.hands[2].slice(0, Math.min(8, state.hands[2].length)).map((_, i) => <View key={i} style={{ marginLeft: -18 }}><CardBack small /></View>)}
          </View>
        </View>

        {/* Left + Right */}
        <View style={[styles.side, styles.left]}>
          <Text style={styles.playerLabel}>Bot-Left • {state.hands[1].length}</Text>
          <View style={styles.stack}>{state.hands[1].slice(0, 6).map((_, i) => <View key={i} style={{ marginTop: -22 }}><CardBack small /></View>)}</View>
        </View>

        <View style={[styles.side, styles.right]}>
          <Text style={styles.playerLabel}>Bot-Right • {state.hands[3].length}</Text>
          <View style={styles.stack}>{state.hands[3].slice(0, 6).map((_, i) => <View key={i} style={{ marginTop: -22 }}><CardBack small /></View>)}</View>
        </View>

        {/* Center Trick */}
        <Animated.View style={[styles.center, { transform: [{ scale: pulse.interpolate({ inputRange: [0,1], outputRange: [1, 1.03] }) }] }]}>
          <Text style={styles.centerTitle}>Trick</Text>
          <View style={styles.trickGrid}>
            {state.trick.map(p => (
              <View key={p.player} style={styles.trickSlot}>
                <Text style={styles.trickWho}>{['You','L','P','R'][p.player]}</Text>
                <CardView card={p.card} />
              </View>
            ))}
            {Array.from({length: 4 - state.trick.length}).map((_,i)=>(
              <View key={`e${i}`} style={[styles.trickSlot, styles.empty]}>
                <Text style={styles.trickWho}> </Text>
                <View style={styles.emptyCard}/>
              </View>
            ))}
          </View>
          <Text style={styles.centerSub}>Center pile: {state.centerPile.length} cards</Text>
        </Animated.View>

        {/* Your Hand */}
        <View style={styles.bottom}>
          <Text style={styles.playerLabel}>You • {state.hands[0].length} cards</Text>
          <View style={styles.hand}>
            {state.hands[0].map((c, idx) => {
              const disabled = state.toAct !== 0 || !youLegal.includes(c.id) || state.phase !== 'play';
              return (
                <View key={c.id} style={{ marginLeft: idx === 0 ? 0 : -10 }}>
                  <CardView
                    card={c}
                    disabled={disabled}
                    highlight={!disabled}
                    onPress={() => play(0, c.id)}
                  />
                </View>
              );
            })}
          </View>
        </View>

        {/* Footer hint */}
        <View style={styles.footer}>
          <Text style={styles.footerTxt}>Rule highlight: follow suit if able. Two consecutive tricks by the same player collects the center pile; last trick always collects.</Text>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  safe: { flex: 1 },
  controls: { position: 'absolute', right: 12, top: 12, flexDirection: 'row', gap: 8 },
  btn: {
    paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: 'rgba(30,60,45,0.18)'
  },
  btnOn: { backgroundColor: 'rgba(230,255,245,0.9)' },
  btnOff: { backgroundColor: 'rgba(255,230,235,0.9)' },
  btnTxt: { fontWeight: '800', color: 'rgb(34,54,44)', fontSize: 12 },

  playerRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  top: { top: 84 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 64, alignItems: 'center' },

  side: { position: 'absolute', top: 180, bottom: 180, width: 140, alignItems: 'center', justifyContent: 'center' },
  left: { left: 8 },
  right: { right: 8 },

  playerLabel: {
    backgroundColor: 'rgba(255,255,255,0.68)', paddingVertical: 6, paddingHorizontal: 10,
    borderRadius: 12, borderWidth: 1, borderColor: 'rgba(30,60,45,0.16)',
    fontWeight: '800', color: 'rgb(34,54,44)', fontSize: 12,
  },

  fanned: { flexDirection: 'row', marginTop: 10, paddingLeft: 18 },
  stack: { marginTop: 10, alignItems: 'center' },

  center: {
    position: 'absolute', left: '50%', top: '50%',
    transform: [{ translateX: -170 }, { translateY: -120 }],
    width: 340, height: 240, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderWidth: 1, borderColor: 'rgba(30,60,45,0.18)',
    alignItems: 'center', justifyContent: 'center',
    padding: 12,
  },
  centerTitle: { fontWeight: '900', color: 'rgb(34,54,44)', marginBottom: 8 },
  centerSub: { marginTop: 10, fontWeight: '800', color: 'rgb(34,54,44)', fontSize: 12 },
  trickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  trickSlot: { width: 120, alignItems: 'center' },
  trickWho: { fontWeight: '900', color: 'rgb(34,54,44)', marginBottom: 4, fontSize: 12 },
  empty: { opacity: 0.55 },
  emptyCard: { width: 70, height: 98, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(30,60,45,0.25)' },

  hand: { flexDirection: 'row', marginTop: 10, paddingHorizontal: 22 },

  footer: { position: 'absolute', left: 12, right: 12, bottom: 12, alignItems: 'center' },
  footerTxt: {
    backgroundColor: 'rgba(255,255,255,0.62)',
    paddingVertical: 8, paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(30,60,45,0.16)',
    fontWeight: '700',
    color: 'rgb(34,54,44)',
    fontSize: 11,
    textAlign: 'center',
  },
});
