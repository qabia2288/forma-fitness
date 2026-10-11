import React from 'react';
import { Pressable, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useDesign } from './design';
import { useAppTheme } from '../theme/ThemeProvider';
import { useAuth } from '../auth/AuthProvider';
import { useReminderStore } from '../store/useReminderStore';

export const settingsTitles = {
  menu: 'Настройки', account: 'Аккаунт', profile: 'Профиль', training: 'Тренировка',
  goals: 'Ежедневные цели', appearance: 'Оформление', reminders: 'Напоминания',
  health: 'Данные здоровья', data: 'Данные и резервная копия',
} as const;
export type SettingsPage = keyof typeof settingsTitles;
const groups = [
  {title: 'ЛИЧНОЕ', items: [
    {id: 'account', icon: 'account-key-outline', hint: 'Вход и синхронизация'},
    {id: 'profile', icon: 'account-outline', hint: 'Имя в приложении'},
  ]},
  {title: 'ПРИЛОЖЕНИЕ', items: [
    {id: 'appearance', icon: 'palette-outline', hint: 'Светлая или тёмная тема'},
    {id: 'reminders', icon: 'bell-outline', hint: 'Дни и время тренировок'},
    {id: 'training', icon: 'timer-outline', hint: 'Отдых между подходами'},
    {id: 'goals', icon: 'target', hint: 'Шаги и вода'},
  ]},
  {title: 'ДАННЫЕ', items: [
    {id: 'health', icon: 'heart-pulse', hint: 'Шаги и сон с телефона'},
    {id: 'data', icon: 'database-outline', hint: 'Экспорт и восстановление дневника'},
  ]},
] as const;

export function SettingsMenu({onNavigate}: {onNavigate: (page: SettingsPage) => void}) {
  const {c, s} = useDesign();
  const {mode} = useAppTheme();
  const auth = useAuth();
  const reminders = useReminderStore(state => state.value);
  const permission = useReminderStore(state => state.permission);
  return <View style={{gap: 22}}>
    {groups.map(group => <View key={group.title} style={{gap: 8}}>
      <Text style={[s.caption, {paddingLeft: 8}]}>{group.title}</Text>
      <View style={{backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, borderRadius: 18, overflow: 'hidden'}}>
        {group.items.map((item, index) => {
          const hint = item.id === 'appearance' ? (mode === 'dark' ? 'Тёмная тема' : 'Светлая тема')
            : item.id === 'reminders' ? (reminders.enabled ? (permission === 'granted' ? `Включены · ${reminders.time}` : 'Нужно разрешение на уведомления') : 'Выключены')
            : item.id === 'account' ? (auth.session?.user.email ?? 'Гостевой режим · войти в аккаунт') : item.hint;
          return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${settingsTitles[item.id]}. ${hint}`} onPress={() => onNavigate(item.id)}
            style={({pressed}) => ({paddingHorizontal: 16, paddingVertical: 14, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? c.soft : c.paper, borderTopWidth: index ? 1 : 0, borderTopColor: c.line})}>
            <View style={{width: 38, height: 38, borderRadius: 12, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center'}}>
              <Icon source={item.icon} size={22} color={c.green} />
            </View>
            <View style={{flex: 1, gap: 4}}>
              <Text style={{color: c.ink, fontSize: 16, fontWeight: '600'}}>{settingsTitles[item.id]}</Text>
              <Text numberOfLines={1} style={s.label}>{hint}</Text>
            </View>
            <Icon source="chevron-right" size={22} color={c.muted} />
          </Pressable>;
        })}
      </View>
    </View>)}
    <Text style={[s.label, {textAlign: 'center'}]}>FORMA · фитнес-дневник</Text>
  </View>;
}
