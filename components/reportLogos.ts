import radarLogo from '../assets/Radar.png';
import mozaicLogo from '../assets/Mozaic.png';

export const reportLogos = {
  radar: { label: 'Radar', image: radarLogo },
  mozaic: { label: 'Mozaic Real Estate', image: mozaicLogo },
} as const;

export type ReportLogo = keyof typeof reportLogos;
