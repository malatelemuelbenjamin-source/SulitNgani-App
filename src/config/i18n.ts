import type { LanguagePreference } from '@/src/types/database';

/**
 * Translation foundation for future full Filipino language support.
 * Phase 1 defaults to English and honestly notes that Filipino translation
 * is in preparation without falsely claiming full localization.
 */
export const TRANSLATIONS: Record<
  LanguagePreference,
  {
    languageName: string;
    availabilityNote: string;
    common: {
      saveChanges: string;
      cancel: string;
      logout: string;
      comingSoon: string;
      loading: string;
    };
  }
> = {
  en: {
    languageName: 'English',
    availabilityNote: 'Default active interface language.',
    common: {
      saveChanges: 'Save Changes',
      cancel: 'Cancel',
      logout: 'Log Out',
      comingSoon: 'Coming Soon',
      loading: 'Loading...',
    },
  },
  fil: {
    languageName: 'Filipino (Foundation)',
    availabilityNote:
      'Filipino translation architecture is ready. Most interface labels currently remain in English during Phase 1.',
    common: {
      saveChanges: 'I-save ang Pagbabago',
      cancel: 'Kanselahin',
      logout: 'Mag-logout',
      comingSoon: 'Malapit Na',
      loading: 'Naglo-load...',
    },
  },
};
