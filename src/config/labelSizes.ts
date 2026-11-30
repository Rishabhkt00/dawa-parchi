import type { LabelSize } from '../types/medication';

export interface LabelSizeConfig {
  paperWidthMm: number;
  contentWidthMm: number;
  paddingMm: number;
}

export const LABEL_SIZES: Record<LabelSize, LabelSizeConfig> = {
  '58mm': {
    paperWidthMm: 58,
    contentWidthMm: 48,
    paddingMm: 3,
  },
  '80mm': {
    paperWidthMm: 80,
    contentWidthMm: 72,
    paddingMm: 4,
  },
};
