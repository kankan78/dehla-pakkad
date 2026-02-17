import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Suit } from '../game/types';

export function Hud(props: { trump: Suit | null; tens0: number; tens1: number; trickNo: number; message: string }) {
  const { trump, tens0, tens1, trickNo, message } = props;
  return (
    <View style={styles.wrap}>
      <Text style={styles.small}>Trick: {trickNo || 0}/13</Text>
      <Text style={styles.small}>Trump: {trump ?? '—'}</Text>
      <Text style={styles.small}>Tens: You {tens0}  •  Bots {tens1}</Text>
      <Text style={styles.msg} numberOfLines={2}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 12,
    top: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: 'rgba(30,60,45,0.18)',
    width: 280,
  },
  small: { color: 'rgb(34,54,44)', fontWeight: '700', fontSize: 12, marginBottom: 2 },
  msg: { color: 'rgb(34,54,44)', fontWeight: '700', fontSize: 12, marginTop: 6 },
});
