import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { themes } from './themeConfig';
import type { Theme, ThemeName } from './themeConfig';
import settingsService from '../services/settingsService';
import { consoleLog } from '../helpers/consoleLogger';
import { LogType } from '../helpers/constants';

interface ThemeContextType {
  currentTheme: Theme;
  isDarkMode: boolean;
  toggleTheme: () => void;
  setTheme: (themeName: ThemeName) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const [currentTheme, setCurrentTheme] = useState<Theme>(themes.light);
  const isDarkMode = currentTheme.name === 'dark';

  useEffect(() => {
    // Load saved theme from settings service - con manejo de errores para iOS
    try {
      const savedTheme = settingsService.getTheme();
      if (savedTheme && themes[savedTheme]) {
        setCurrentTheme(themes[savedTheme]);
      }
    } catch (error) {
      consoleLog(LogType.WARN, 'Could not load saved theme, using default', error);
    }
  }, []);

  useEffect(() => {
    // Apply theme class to document - con manejo de errores para iOS
    try {
      document.documentElement.className = currentTheme.name;
    } catch (error) {
      consoleLog(LogType.WARN, 'Could not set theme class', error);
    }
    
    // Save theme to settings service - con manejo de errores para iOS
    try {
      settingsService.setTheme(currentTheme.name);
    } catch (error) {
      consoleLog(LogType.WARN, 'Could not save theme', error);
    }
  }, [currentTheme]);

  const toggleTheme = () => {
    const newTheme = currentTheme.name === 'light' ? themes.dark : themes.light;
    setCurrentTheme(newTheme);
  };

  const setTheme = (themeName: ThemeName) => {
    setCurrentTheme(themes[themeName]);
  };

  const value = {
    currentTheme,
    isDarkMode,
    toggleTheme,
    setTheme,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};