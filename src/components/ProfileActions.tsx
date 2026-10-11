import React from 'react';
import { View } from 'react-native';
import { RoundButton } from './design';

export function ProfileActions({onProfile, onSettings}: {onProfile: () => void; onSettings: () => void}) {
  return <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
    <RoundButton icon="account-outline" label="Открыть профиль" onPress={onProfile} />
    <RoundButton icon="cog-outline" label="Открыть настройки" onPress={onSettings} />
  </View>;
}
