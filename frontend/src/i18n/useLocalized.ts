import { useTranslation } from 'react-i18next'

// Names stored in both languages (categories, branches) as the backend sends them: nameLt/nameEn or branchNameLt/En.
export function useLocalized() {
  const { i18n } = useTranslation()
  return (lt: string, en: string) => (i18n.language === 'en' ? en : lt)
}

type Named = { nameLt: string; nameEn: string }

// The backend sorts by the Lithuanian name, which looks random once the English names are shown.
export function useSortedByName() {
  const { i18n } = useTranslation()
  const en = i18n.language === 'en'
  return <T extends Named>(items: T[]) =>
    [...items].sort((a, b) =>
      en
        ? a.nameEn.localeCompare(b.nameEn, 'en')
        : a.nameLt.localeCompare(b.nameLt, 'lt'),
    )
}
