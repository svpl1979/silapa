/**
 * Multi-theme color configuration for Silapa
 * Default: 'blue' (original) + 'emerald' (สีเขียว), 'pink' (สีชมพู), 'purple' (สีม่วง)
 */

export const THEME_LS_KEY = 'silapa_theme_color';

export const THEME_OPTIONS = [
  {
    id: 'blue',
    label: 'ฟ้า (เดิม)',
    swatch: '#0066e6',
    swatchGradient: 'linear-gradient(135deg, #0052cc 0%, #0091ea 100%)',
  },
  {
    id: 'emerald',
    label: 'สีเขียว',
    swatch: '#059669',
    swatchGradient: 'linear-gradient(135deg, #047857 0%, #10b981 100%)',
  },
  {
    id: 'pink',
    label: 'สีชมพู',
    swatch: '#ec4899',
    swatchGradient: 'linear-gradient(135deg, #db2777 0%, #f472b6 100%)',
  },
  {
    id: 'blush',
    label: 'ชมพูอ่อน',
    swatch: '#f9a8d4',
    swatchGradient: 'linear-gradient(135deg, #f472b6 0%, #fbcfe8 100%)',
  },
  {
    id: 'purple',
    label: 'สีม่วง',
    swatch: '#7c3aed',
    swatchGradient: 'linear-gradient(135deg, #6d28d9 0%, #a855f7 100%)',
  },
];

const VALID_IDS = new Set(THEME_OPTIONS.map((t) => t.id));

export const normalizeThemeId = (id) => (VALID_IDS.has(id) ? id : 'blue');

export const getStoredTheme = () => {
  try {
    return normalizeThemeId(localStorage.getItem(THEME_LS_KEY));
  } catch {
    return 'blue';
  }
};

export const applyThemeToDocument = (themeId) => {
  const valid = normalizeThemeId(themeId);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', valid);
  }
  try {
    localStorage.setItem(THEME_LS_KEY, valid);
  } catch {
    // ignore storage errors
  }
  return valid;
};
