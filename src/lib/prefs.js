import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_KEY = 'smartsched_theme';

export const loadThemeMode = async () => {
  try {
    const value = await AsyncStorage.getItem(THEME_KEY);
    return value === 'dark' ? 'dark' : 'light';
  } catch (e) {
    return 'light';
  }
};

export const saveThemeMode = async (mode) => {
  try {
    await AsyncStorage.setItem(THEME_KEY, mode);
  } catch (e) {
    // a failed save only means the choice is not remembered
  }
};