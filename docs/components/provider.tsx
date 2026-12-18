'use client';
import SearchDialog from '@/components/search';
import { defineTranslations } from 'fumadocs-core/i18n';
import { i18nProvider, uiTranslations } from 'fumadocs-ui/i18n';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { fr } from '@fumadocs/language/fr';
import { type ReactNode } from 'react';

// Interface en français, sans routage par langue : le site n'a qu'une langue
const translations = defineTranslations().extend(uiTranslations()).preset(fr());

export function Provider({ children }: { children: ReactNode }) {
  return (
    <RootProvider search={{ SearchDialog }} i18n={i18nProvider(translations)}>
      {children}
    </RootProvider>
  );
}
