import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/ThemeProvider';

const backgrounds = {
  dark: require('../../assets/forma-pattern-dark.png'),
  light: require('../../assets/forma-pattern-light.png'),
};

/** Decorative, fixed background; cards remain opaque to keep text readable. */
export function ThemeBackground({children}: {children: React.ReactNode}) {
  const {mode, colors} = useAppTheme();
  return <View style={{flex: 1, backgroundColor: colors.bg}}>
    <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Image source={backgrounds.dark} accessible={false} fadeDuration={0} resizeMode="repeat" style={[StyleSheet.absoluteFill, {opacity: mode === 'dark' ? 1 : 0}]} />
      <Image source={backgrounds.light} accessible={false} fadeDuration={0} resizeMode="repeat" style={[StyleSheet.absoluteFill, {opacity: mode === 'light' ? 1 : 0}]} />
    </View>
    {children}
  </View>;
}
