export interface WarningOption {
  id: string;
  en: string;
  hi: string;
}

export const WARNING_OPTIONS: WarningOption[] = [
  {
    id: 'keep_away_children',
    en: 'Keep out of reach of children',
    hi: 'बच्चों की पहुँच से दूर रखें',
  },
  {
    id: 'cool_dry_place',
    en: 'Store in a cool, dry place',
    hi: 'ठंडी, सूखी जगह पर रखें',
  },
  {
    id: 'external_use_only',
    en: 'For external use only',
    hi: 'केवल बाहरी उपयोग के लिए',
  },
];
