import { NativeModules, Platform } from 'react-native';

const { WidgetBridge } = NativeModules;

export function updateWidgetData(avgRating: number, date: string): void {
  if (Platform.OS !== 'android') return;
  WidgetBridge?.updateWidgetData(avgRating, date);
}
