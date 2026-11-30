export interface Theme {
  name: 'light' | 'dark';
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
  };
}

export const lightTheme: Theme = {
  name: 'light',
  colors: {
    primary: '#E91E63',
    secondary: '#FF6B9D',
    background: '#FFFFFF',
    surface: '#F8F9FA',
    text: '#2D3748'
  }
};

export const darkTheme: Theme = {
  name: 'dark',
  colors: {
    primary: '#F06292',
    secondary: '#FFB3D1',
    background: '#1A202C',
    surface: '#2D3748',
    text: '#F7FAFC'
  }
};

export const themes = {
  light: lightTheme,
  dark: darkTheme
};

export type ThemeName = keyof typeof themes;