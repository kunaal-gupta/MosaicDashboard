
import React, { createContext, useContext, useState, useEffect } from 'react';
import { BrandConfig } from '../types';
import { AGENT_DATA, TERMS_TEXT } from '../constants';

const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
};

const generatePalette = (hex: string) => {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;
    const { r, g, b } = rgb;
    const mix = (c1: number, c2: number, w: number) => Math.round(c1 * (1 - w) + c2 * w);
    return {
        50: `${mix(r, 255, 0.95)} ${mix(g, 255, 0.95)} ${mix(b, 255, 0.95)}`,
        100: `${mix(r, 255, 0.9)} ${mix(g, 255, 0.9)} ${mix(b, 255, 0.9)}`,
        200: `${mix(r, 255, 0.7)} ${mix(g, 255, 0.7)} ${mix(b, 255, 0.7)}`,
        300: `${mix(r, 255, 0.5)} ${mix(g, 255, 0.5)} ${mix(b, 255, 0.5)}`,
        400: `${mix(r, 255, 0.3)} ${mix(g, 255, 0.3)} ${mix(b, 255, 0.3)}`,
        500: `${r} ${g} ${b}`, 
        600: `${mix(r, 0, 0.1)} ${mix(g, 0, 0.1)} ${mix(b, 0, 0.1)}`,
        700: `${mix(r, 0, 0.3)} ${mix(g, 0, 0.3)} ${mix(b, 0, 0.3)}`,
        800: `${mix(r, 0, 0.5)} ${mix(g, 0, 0.5)} ${mix(b, 0, 0.5)}`,
        900: `${mix(r, 0, 0.7)} ${mix(g, 0, 0.7)} ${mix(b, 0, 0.7)}`,
    };
};

interface ConfigContextType {
  config: BrandConfig;
  updateConfig: (newConfig: Partial<BrandConfig>) => void;
}

const defaultConfig: BrandConfig = {
  companyName: "MOZAIC",
  logoUrl: null,
  primaryColor: "#10b981", // Emerald 500
  secondaryColor: "#334155", // Slate 700
  accentColor: "#f59e0b", // Amber 500
  agent: AGENT_DATA,
  terms: TERMS_TEXT
};

const ConfigContext = createContext<ConfigContextType | undefined>(undefined);

export const ConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<BrandConfig>(defaultConfig);

  // Apply colors to :root dynamically
  useEffect(() => {
    const root = document.documentElement;

    // Primary Palette
    const palette = generatePalette(config.primaryColor);
    if (palette) {
        Object.entries(palette).forEach(([shade, value]) => {
            root.style.setProperty(`--color-primary-${shade}`, value);
        });
    }

    // Secondary & Accent (Simple mapping for now)
    const secRgb = hexToRgb(config.secondaryColor);
    if (secRgb) root.style.setProperty('--color-secondary', `${secRgb.r} ${secRgb.g} ${secRgb.b}`);

    const accRgb = hexToRgb(config.accentColor);
    if (accRgb) root.style.setProperty('--color-accent', `${accRgb.r} ${accRgb.g} ${accRgb.b}`);

  }, [config.primaryColor, config.secondaryColor, config.accentColor]);

  const updateConfig = (newConfig: Partial<BrandConfig>) => {
    setConfig(prev => ({ ...prev, ...newConfig }));
  };

  return (
    <ConfigContext.Provider value={{ config, updateConfig }}>
      {children}
    </ConfigContext.Provider>
  );
};

export const useConfig = () => {
  const context = useContext(ConfigContext);
  if (!context) {
    throw new Error('useConfig must be used within a ConfigProvider');
  }
  return context;
};
