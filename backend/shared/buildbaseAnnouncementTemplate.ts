export const announcementPages = [
  { value: 'all', label: 'All pages' },
  { value: '/', label: 'Home' },
  { value: '/inventory', label: 'Inventory' },
  { value: '/analytics', label: 'Analytics' },
  { value: '/search', label: 'Search' },
  { value: '/quick-possession', label: 'Quick Possession' },
  { value: '/hotlist', label: 'Hotlist' },
  { value: '/price-drops', label: 'Promotionals' },
];
export const announcementDisplays = {
  banner: 'Static top bar',
  ticker: 'Moving top bar',
  popup: 'Popup',
};
export const announcementFrequencies = {
  always: 'Every visit',
  once_per_session: 'Once per session',
  once_per_day: 'Once per day',
};

export interface BuildbaseAnnouncementTemplate {
  title: string;
  clientMessage: string;
  staffMessage: string;
  display: keyof typeof announcementDisplays;
  frequency: keyof typeof announcementFrequencies;
  pages: string[];
}

const defaultMessage = 'Our inventory feed is temporarily unavailable. Listings may be out of date while we retry the update.';
export const defaultBuildbaseAnnouncementTemplate: BuildbaseAnnouncementTemplate = {
  title: 'Inventory updates delayed',
  clientMessage: defaultMessage,
  staffMessage: defaultMessage,
  display: 'banner',
  frequency: 'always',
  pages: ['all'],
};
