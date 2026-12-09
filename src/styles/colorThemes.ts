import {
  CanvasThemeId,
  ColorThemeId,
  ComponentDefinition,
  ComponentInstance,
  CustomThemePalette,
  NetLabel,
  ProjectSettings,
  Wire,
} from '../model/types';
import { DEFAULT_SCHEMATIC_INK } from '../library/razaviTypography';

export interface ThemeSpec {
  id: ColorThemeId;
  label: string;
  description: string;
}

export const COLOR_THEMES: ThemeSpec[] = [
  { id: 'classic-black', label: 'Classic Black', description: 'Razavi textbook monochrome ink' },
  { id: 'scientific-blue', label: 'Scientific Blue', description: 'Deep navy devices & cobalt accents' },
  { id: 'soft-color', label: 'Soft Color', description: 'Subtle category-coded academic palette' },
  { id: 'custom', label: 'Custom Theme', description: 'User-defined default colors' },
];

export interface CanvasThemeColors {
  background: string;
  sheetFill: string;
  sheetBorder: string;
  minorGrid: string;
  majorGrid: string;
  originCross: string;
  defaultInk: string;
  subtleInk: string;
  isDark: boolean;
}

export function getCanvasThemeColors(
  canvasTheme: CanvasThemeId,
  publicationMode: boolean,
): CanvasThemeColors {
  if (publicationMode) {
    return {
      background: '#FFFFFF',
      sheetFill: '#FFFFFF',
      sheetBorder: '#CBD5E1',
      minorGrid: 'transparent',
      majorGrid: 'transparent',
      originCross: 'transparent',
      defaultInk: DEFAULT_SCHEMATIC_INK,
      subtleInk: '#475569',
      isDark: false,
    };
  }
  switch (canvasTheme) {
    case 'light-grid':
      return {
        background: '#F4F6F9',
        sheetFill: '#FFFFFF',
        sheetBorder: '#94A3B8',
        minorGrid: '#E2E8F0',
        majorGrid: '#CBD5E1',
        originCross: '#94A3B8',
        defaultInk: DEFAULT_SCHEMATIC_INK,
        subtleInk: '#475569',
        isDark: false,
      };
    case 'dark-canvas':
      return {
        background: '#0F172A',
        sheetFill: '#111C33',
        sheetBorder: '#334155',
        minorGrid: '#1E293B',
        majorGrid: '#334155',
        originCross: '#475569',
        defaultInk: '#E2E8F0',
        subtleInk: '#94A3B8',
        isDark: true,
      };
    case 'white-paper':
    default:
      return {
        background: '#FFFFFF',
        sheetFill: '#FFFFFF',
        sheetBorder: '#94A3B8',
        minorGrid: '#D8DFE8',
        majorGrid: '#A8B3C4',
        originCross: '#94A3B8',
        defaultInk: DEFAULT_SCHEMATIC_INK,
        subtleInk: '#475569',
        isDark: false,
      };
  }
}

function softColorForDevice(def: ComponentDefinition): string {
  switch (def.deviceClass) {
    case 'mos':
    case 'bjt':
    case 'jfet':
      return '#1E293B';
    case 'resistor':
    case 'capacitor':
    case 'inductor':
    case 'transformer':
      return '#0F766E';
    case 'amplifier':
    case 'comparator':
    case 'building_block':
      return '#1D4ED8';
    case 'gate':
    case 'latch':
      return '#6D28D9';
    case 'switch':
    case 'dram':
      return '#0369A1';
    case 'supply':
      return '#991B1B';
    case 'port':
      return '#334155';
    default:
      return '#111827';
  }
}

function defaultColorForTheme(
  theme: ColorThemeId,
  custom: CustomThemePalette,
  role: 'device' | 'wire' | 'label' | 'pinLabel' | 'annotation',
  def?: ComponentDefinition,
  isDarkCanvas = false,
): string {
  if (isDarkCanvas && theme === 'classic-black') {
    return role === 'pinLabel' ? '#94A3B8' : '#E2E8F0';
  }
  switch (theme) {
    case 'scientific-blue':
      if (role === 'device') return isDarkCanvas ? '#93C5FD' : '#1E3A8A';
      if (role === 'wire') return isDarkCanvas ? '#CBD5E1' : '#0F172A';
      if (role === 'label') return isDarkCanvas ? '#60A5FA' : '#1D4ED8';
      if (role === 'pinLabel') return isDarkCanvas ? '#94A3B8' : '#475569';
      return isDarkCanvas ? '#E2E8F0' : '#1E3A8A';
    case 'soft-color':
      if (role === 'device' && def) return isDarkCanvas ? '#CBD5E1' : softColorForDevice(def);
      if (role === 'wire') return isDarkCanvas ? '#CBD5E1' : '#1E293B';
      if (role === 'label') return isDarkCanvas ? '#93C5FD' : '#1D4ED8';
      if (role === 'pinLabel') return '#64748B';
      return isDarkCanvas ? '#E2E8F0' : '#1E293B';
    case 'custom':
      return custom[role] || DEFAULT_SCHEMATIC_INK;
    case 'classic-black':
    default:
      return role === 'pinLabel' ? '#475569' : DEFAULT_SCHEMATIC_INK;
  }
}

export interface ResolvedColors {
  stroke: string;
  label: string;
  pinLabel: string;
}

export function resolveInstanceColors(
  inst: ComponentInstance,
  def: ComponentDefinition,
  settings: ProjectSettings,
  forExport = false,
  monochromeOverride?: boolean,
): ResolvedColors {
  const mono =
    monochromeOverride ?? (settings.publicationMode && settings.publicationMonochrome);
  if (mono) {
    return { stroke: DEFAULT_SCHEMATIC_INK, label: DEFAULT_SCHEMATIC_INK, pinLabel: '#374151' };
  }
  const isDark = !forExport && !settings.publicationMode && settings.canvasTheme === 'dark-canvas';
  const baseRole = def.isAnnotation ? 'annotation' : 'device';
  const stroke =
    inst.color || defaultColorForTheme(settings.colorTheme, settings.customTheme, baseRole, def, isDark);
  const label =
    inst.labelColor ||
    inst.color ||
    defaultColorForTheme(
      settings.colorTheme,
      settings.customTheme,
      def.isAnnotation ? 'annotation' : 'device',
      def,
      isDark,
    );
  const pinLabel =
    inst.pinLabelColor ||
    defaultColorForTheme(settings.colorTheme, settings.customTheme, 'pinLabel', def, isDark);
  return { stroke, label, pinLabel };
}

export function resolveWireColor(
  wire: Wire,
  settings: ProjectSettings,
  forExport = false,
  monochromeOverride?: boolean,
): string {
  const mono =
    monochromeOverride ?? (settings.publicationMode && settings.publicationMonochrome);
  if (mono) return DEFAULT_SCHEMATIC_INK;
  const isDark = !forExport && !settings.publicationMode && settings.canvasTheme === 'dark-canvas';
  return wire.color || defaultColorForTheme(settings.colorTheme, settings.customTheme, 'wire', undefined, isDark);
}

export function resolveNetLabelColor(
  label: NetLabel,
  settings: ProjectSettings,
  forExport = false,
  monochromeOverride?: boolean,
): string {
  const mono =
    monochromeOverride ?? (settings.publicationMode && settings.publicationMonochrome);
  if (mono) return DEFAULT_SCHEMATIC_INK;
  const isDark = !forExport && !settings.publicationMode && settings.canvasTheme === 'dark-canvas';
  return label.color || defaultColorForTheme(settings.colorTheme, settings.customTheme, 'label', undefined, isDark);
}
