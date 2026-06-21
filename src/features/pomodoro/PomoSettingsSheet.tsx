import { ThemeColors } from "@/constants/theme";
/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Stepper } from '@/components/Stepper';
import { Icon } from '@/components/Icon';
import { useTheme, useStyles } from '@/hooks/use-theme';

interface Config { work: number; brk: number; cycles: number; }
interface Props { open: boolean; onClose: () => void; config: Config; onApply: (c: Config) => void; }

export function PomoSettingsSheet({ open, onClose, config, onApply }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const [work, setWork] = useState(config.work);
  const [brk, setBrk] = useState(config.brk);
  const [cycles, setCycles] = useState(config.cycles);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) { setWork(config.work); setBrk(Math.max(5, config.brk)); setCycles(config.cycles); } }, [open]);

  return (
    <Sheet open={open} onClose={onClose} maxH={460}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Timer settings</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>
        <Stepper label="Work" unit="min" value={work} setValue={setWork} min={5} max={60} step={5} />
        <Stepper label="Break" unit="min" value={brk} setValue={setBrk} min={5} max={30} step={5} />
        <Stepper label="Cycles" value={cycles} setValue={setCycles} min={1} max={8} step={1} />
        <Pressable onPress={() => { onApply({ work, brk, cycles }); onClose(); }}
          style={[styles.applyBtn, { backgroundColor: theme.accent }]}>
          <Text style={styles.applyTxt}>Apply</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  applyBtn: { marginTop: 20, paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
  applyTxt: { fontSize: 15.5, fontWeight: '700', color: '#fff' },
});
