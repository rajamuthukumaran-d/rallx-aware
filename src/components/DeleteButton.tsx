import { ThemeColors } from "@/constants/theme";
import { useTheme, useStyles } from "@/hooks/use-theme";
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Icon } from './Icon';

interface Props {
  onDelete: () => void;
  size?: number;
  resetDelay?: number;
}

export function DeleteButton({ onDelete, size = 18, resetDelay = 2000 }: Props) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, []);

  const handlePress = () => {
    if (!armed) {
      setArmed(true);
      timer.current = setTimeout(() => setArmed(false), resetDelay);
    } else {
      if (timer.current) clearTimeout(timer.current);
      setArmed(false);
      onDelete();
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      style={[styles.btn, armed && styles.armed]}
    >
      <Icon name="trash" size={size} color={armed ? '#fff' : theme.colors.onFaint} />
    </Pressable>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  btn: { width: 34, height: 34, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  armed: { backgroundColor: '#E5373780' },
});
