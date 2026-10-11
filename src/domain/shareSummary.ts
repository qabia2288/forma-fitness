import { Share } from 'react-native';
export async function shareSummary(message: string): Promise<string | null> {
  await Share.share({ title: 'Моя тренировка в Forma', message });
  return null;
}
