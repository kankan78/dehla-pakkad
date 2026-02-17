import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Suit } from '../game/types';

const suitImg: Record<Suit, any> = {
  '♠': require('../../assets/suit_spades.png'),
  '♥': require('../../assets/suit_hearts.png'),
  '♦': require('../../assets/suit_diamonds.png'),
  '♣': require('../../assets/suit_clubs.png'),
};

const isRed = (s: Suit) => s === '♥' || s === '♦';

export function CardView(props: {
  card: Card;
  onPress?: () => void;
  disabled?: boolean;
  small?: boolean;
  highlight?: boolean;
}) {
  const { card, onPress, disabled, small, highlight } = props;
  const C = (
    <View style={[styles.card, small && styles.small, highlight && styles.highlight, disabled && styles.disabled]}>
      <View style={styles.corner}>
        <Text style={[styles.rank, isRed(card.suit) && styles.red]}>{card.rank}</Text>
        <Image source={suitImg[card.suit]} style={styles.suitSmall} />
      </View>
      <Image source={suitImg[card.suit]} style={styles.suitBig} />
      <View style={[styles.corner, styles.cornerBR]}>
        <Text style={[styles.rank, isRed(card.suit) && styles.red]}>{card.rank}</Text>
        <Image source={suitImg[card.suit]} style={styles.suitSmall} />
      </View>
    </View>
  );

  if (!onPress) return C;
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [pressed && { transform: [{ translateY: 2 }] }]}>
      {C}
    </Pressable>
  );
}

export function CardBack({ small }: { small?: boolean }) {
  return <Image source={require('../../assets/card_back.png')} style={[styles.back, small && styles.backSmall]} />;
}

const styles = StyleSheet.create({
  card: {
    width: 70,
    height: 98,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(30,60,45,0.25)',
    overflow: 'hidden',
  },
  small: { width: 44, height: 62, borderRadius: 10 },
  highlight: { borderColor: 'rgba(255,180,90,0.8)', borderWidth: 2 },
  disabled: { opacity: 0.6 },
  corner: { position: 'absolute', left: 6, top: 6, alignItems: 'center' },
  cornerBR: { left: undefined, top: undefined, right: 6, bottom: 6, transform: [{ rotate: '180deg' }] },
  rank: { fontSize: 13, fontWeight: '700', color: 'rgb(40,60,50)' },
  red: { color: 'rgb(190,60,80)' },
  suitSmall: { width: 12, height: 12, marginTop: 1 },
  suitBig: { width: 36, height: 36, alignSelf: 'center', marginTop: 30, opacity: 0.9 },
  back: { width: 70, height: 98, borderRadius: 12 },
  backSmall: { width: 44, height: 62, borderRadius: 10 },
});
