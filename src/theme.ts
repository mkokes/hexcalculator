import { theme, type ThemeConfig } from 'antd';

export type Mode = 'light' | 'dark';
export type ThemePref = Mode | 'system';

// Also read by the inline script in index.html, which sets the theme before first paint.
export const THEME_KEY = 'hexcalc_theme';

// Hex mirror of the Would? By Marty Warm Workshop theme (styleguide/tailwind.css). antd needs real
// colours to derive hover/active shades, so it can't read the CSS variables; keep these in step.
export const palette = {
  light: {
    link: '#8F5420',
    bg: '#F6EFE4',
    surface: '#FBF7F0',
    text: '#2A1D15',
    textMuted: '#6A5545',
    border: '#E2D3BE',
    danger: '#A82C24',
  },
  dark: {
    link: '#E7B57E',
    bg: '#1C1410',
    surface: '#2C2019',
    text: '#F3E9DC',
    textMuted: '#C4AF9A',
    border: '#3D2D22',
    danger: '#F07B72',
  },
};

export const accent = {
  light: { fill: '#C8843E', hover: '#B47333', active: '#9E6228', onFill: '#24170F' },
  dark: { fill: '#D9A066', hover: '#E4B07A', active: '#C8843E', onFill: '#24170F' },
};

export function themeConfig(mode: Mode): ThemeConfig {
  const c = palette[mode];
  const a = accent[mode];
  return {
    algorithm: mode === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      // antd's "primary" drives links, focus and selected states: the link role.
      colorPrimary: c.link,
      colorLink: c.link,
      // The danger role, so solid danger buttons and error text pass contrast in both modes.
      colorError: c.danger,
      colorTextLightSolid: mode === 'dark' ? a.onFill : '#FFFFFF',
      colorBgLayout: c.bg,
      colorBgContainer: c.bg,
      colorBgElevated: mode === 'dark' ? c.surface : c.bg,
      colorText: c.text,
      colorTextSecondary: c.textMuted,
      // Typography type="secondary" reads colorTextDescription, so it gets the muted role too.
      colorTextDescription: c.textMuted,
      colorBorder: c.border,
      colorBorderSecondary: c.border,
      borderRadius: 10, // --radius-md
      borderRadiusLG: 14,
      borderRadiusSM: 6, // --radius-sm
      fontFamily: "'Montserrat', system-ui, -apple-system, 'Segoe UI', sans-serif",
    },
    components: {
      // Primary buttons use the warm amber fill with dark espresso text, and every button is a pill.
      Button: {
        colorPrimary: a.fill,
        colorPrimaryHover: a.hover,
        colorPrimaryActive: a.active,
        primaryColor: a.onFill,
        // Keep default-button hover on the link role.
        defaultHoverColor: c.link,
        defaultHoverBorderColor: c.link,
        defaultActiveColor: c.link,
        defaultActiveBorderColor: c.link,
        // Pin solid danger buttons to the danger role: antd's dark algorithm would shift colorError
        // and drop the text contrast below 4.5:1.
        colorError: c.danger,
        colorErrorHover: c.danger,
        colorErrorActive: c.danger,
        dangerColor: mode === 'dark' ? a.onFill : '#FFFFFF',
        primaryShadow: 'none',
        borderRadius: 9999,
        borderRadiusLG: 9999,
        borderRadiusSM: 9999,
      },
      // Cards sit on the surface colour with a 1px border instead of a shadow.
      Card: { colorBgContainer: c.surface },
      Layout: { headerBg: c.surface, bodyBg: c.bg },
      // The selected segment uses the warm amber fill, like the primary action.
      Segmented: {
        itemSelectedBg: a.fill,
        itemSelectedColor: a.onFill,
        trackBg: c.surface,
      },
    },
  };
}
