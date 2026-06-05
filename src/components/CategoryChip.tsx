import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import type { Category } from '@/db/schema';

interface CategoryChipProps {
  catObj: Category;
  size?: 'sm' | 'md';
  selected?: boolean;
  onPress?: () => void;
}

export function CategoryChip({ catObj: c, size = 'md', selected, onPress }: CategoryChipProps) {
  const small = size === 'sm';
  const Wrapper = onPress ? Pressable : View;
  return (
    <Wrapper onPress={onPress}
      style={[styles.chip, {
        paddingVertical: small ? 5 : 7,
        paddingLeft: small ? 8 : 10,
        paddingRight: small ? 10 : 13,
        backgroundColor: selected ? c.color : c.color + '22',
        borderColor: selected ? c.color : c.color + '33',
      }]}>
      <Text style={{ fontSize: small ? 13 : 14 }}>{c.icon}</Text>
      <Text
        numberOfLines={1}
        style={[styles.label, {
          fontSize: small ? 12.5 : 13.5,
          color: selected ? '#0b0c0f' : c.color,
          maxWidth: 180,
        }]}
      >
        {c.name.length > 25 ? c.name.slice(0, 25) + '…' : c.name}
      </Text>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 999, borderWidth: 1,
  },
  label: { fontWeight: '600', letterSpacing: 0.1 },
});
