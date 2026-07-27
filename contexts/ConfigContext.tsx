import React, { createContext, useContext, useState, useEffect } from 'react';
import { BrandConfig, SectionAccessSettings } from '../types';
import { AGENT_DATA, TERMS_TEXT } from '../constants';
// @ts-ignore
import radarLogo from '../assets/Radar.png';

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
    const mix = (color1: number, color2: number, weight: number) => Math.round(color1 * (1 - weight) + color2 * weight);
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
  companyName: "Radar",
  logoUrl: radarLogo,
  primaryColor: "#06b6d4", // Cyan 500
  secondaryColor: "#0f172a", // Slate 900
  accentColor: "#ec4899", // Pink 500
  
  // Default Typography and Styling
  fontHeading: "Outfit",
  fontBody: "Plus Jakarta Sans",
  borderRadius: "1rem",

  // Content
  heroTitle: "Discover Modern Living",
  heroSubtitle: "Exclusive access to the finest new construction homes. Browse inventory, view floor plans, and book your private tour today.",

  agent: AGENT_DATA,
  terms: TERMS_TEXT,
  sectionAccess: {
    inventory: false,
    analytics: true,
    search: false,
    hotlist: false,
  }
};

const ConfigContext = createContext<ConfigContextType | undefined>(undefined);

export const ConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<BrandConfig>(defaultConfig);

  useEffect(() => {
    fetch('/api/site-settings/access')
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((sectionAccess: SectionAccessSettings) => {
        setConfig((previous) => ({ ...previous, sectionAccess }));
      })
      .catch(() => undefined);
  }, []);

  // Apply colors to :root dynamically for full white-labeling support
  useEffect(() => {
    const root = document.documentElement;

    // 1. Generate Full Primary Palette
    const palette = generatePalette(config.primaryColor);
    if (palette) {
        Object.entries(palette).forEach(([shade, value]) => {
            root.style.setProperty(`--color-primary-${shade}`, value);
        });
    }

    // 2. Set specific brand variables
    root.style.setProperty('--brand-primary', config.primaryColor);
    root.style.setProperty('--brand-secondary', config.secondaryColor);
    root.style.setProperty('--brand-accent', config.accentColor);

    // 3. Generate Dynamic Gradients
    const isDefault = config.primaryColor === '#06b6d4' && config.accentColor === '#ec4899';
    const gradient = isDefault 
        ? 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 50%, #06b6d4 100%)'
        : `linear-gradient(135deg, ${config.accentColor} 0%, ${config.primaryColor} 100%)`;
    const gradientHover = isDefault
        ? 'linear-gradient(135deg, #db2777 0%, #7c3aed 50%, #0891b2 100%)'
        : `linear-gradient(135deg, ${config.accentColor} 0%, ${config.primaryColor} 80%)`;

    root.style.setProperty('--brand-gradient', gradient);
    root.style.setProperty('--brand-gradient-hover', gradientHover);

    // 4. Update Styling Variables (Radius)
    root.style.setProperty('--radius-base', config.borderRadius || '1rem');

    // 5. Update Fonts & Inject
    const headingFont = config.fontHeading || 'Outfit';
    const bodyFont = config.fontBody || 'Plus Jakarta Sans';
    
    root.style.setProperty('--font-heading', `"${headingFont}", sans-serif`);
    root.style.setProperty('--font-body', `"${bodyFont}", sans-serif`);

    const fontsToLoad = [headingFont, bodyFont].filter((font, index, fontsArray) => fontsArray.indexOf(font) === index);
    const fontQuery = fontsToLoad.map(f => `family=${f.replace(/ /g, '+')}:wght@300;400;500;600;700;800`).join('&');
    
    const linkId = 'dynamic-fonts';
    let link = document.getElementById(linkId) as HTMLLinkElement;
    if (!link) {
        link = document.createElement('link');
        link.id = linkId;
        link.rel = 'stylesheet';
        document.head.appendChild(link);
    }
    // Only update href if changed to avoid flicker
    const newHref = `https://fonts.googleapis.com/css2?${fontQuery}&display=swap`;
    if (link.href !== newHref) {
        link.href = newHref;
    }

  }, [config]);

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
