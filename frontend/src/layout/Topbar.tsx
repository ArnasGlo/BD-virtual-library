import { useTranslation } from 'react-i18next'
import { useLocalized, useSortedByName } from '../i18n/useLocalized.ts'
import { Burger, Select, TextInput } from '@mantine/core'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { MdSearch } from 'react-icons/md'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { getBranches } from '../api/branches.ts'
import { useApiData } from '../hooks/useApiData.ts'
import { useSelectedBranch } from '../hooks/useSelectedBranch.ts'
import LanguageSwitch from '../i18n/LanguageSwitch.tsx'
import classes from './Topbar.module.css'

const allBranches = 'all'

type TopbarProps = {
  menuOpened: boolean
  // Set only on small screens, where the sidebar is a drawer.
  onMenuClick?: () => void
}

function Topbar({ menuOpened, onMenuClick }: TopbarProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'topbar' })
  const [searchParams] = useSearchParams()
  const urlSearch = searchParams.get('search') ?? ''

  return (
    <header className={classes.topbar}>
      {onMenuClick && (
        <Burger
          opened={menuOpened}
          onClick={onMenuClick}
          size="sm"
          aria-label={menuOpened ? t('closeMenu') : t('openMenu')}
        />
      )}
      {/* Keyed by the URL value, so the box follows the URL when a category link clears the search. */}
      <SearchBox key={urlSearch} initial={urlSearch} />
      <BranchPicker />
      <LanguageSwitch />
    </header>
  )
}

type SearchBoxProps = {
  initial: string
}

function SearchBox({ initial }: SearchBoxProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'topbar' })
  const [value, setValue] = useState(initial)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    // On the catalog the other filters stay; from another page the search starts fresh.
    const params = new URLSearchParams(
      pathname === '/catalog' ? searchParams : undefined,
    )
    const search = value.trim()
    if (search) {
      params.set('search', search)
    } else {
      params.delete('search')
    }
    params.delete('page')
    navigate(`/catalog?${params}`)
  }

  return (
    <form role="search" onSubmit={handleSubmit} className={classes.search}>
      <TextInput
        type="search"
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
        placeholder={t('search')}
        aria-label={t('search')}
        leftSection={<MdSearch size={16} />}
        leftSectionPointerEvents="none"
        classNames={{ input: classes.searchInput }}
      />
    </form>
  )
}

function BranchPicker() {
  const { t } = useTranslation(undefined, { keyPrefix: 'topbar' })
  const localized = useLocalized()
  const sortedByName = useSortedByName()
  const [branchId, setBranchId] = useSelectedBranch()
  const [, setSearchParams] = useSearchParams()
  const { data: branches } = useApiData(getBranches, [])
  // A remembered branch that no longer exists would silently empty the catalog.
  const unknownBranch =
    branches !== undefined &&
    branchId !== null &&
    !branches.some((b) => b.id === branchId)
  useEffect(() => {
    if (unknownBranch) {
      setBranchId(null)
    }
  }, [unknownBranch, setBranchId])

  function handleChange(value: string | null) {
    setBranchId(value === null || value === allBranches ? null : Number(value))
    // Another branch has fewer results; staying on page 5 could show an empty page.
    setSearchParams(
      (params) => {
        params.delete('page')
        return params
      },
      { replace: true },
    )
  }

  return (
    <Select
      aria-label={t('branch')}
      data={[
        { value: allBranches, label: t('allBranches') },
        ...sortedByName(branches ?? []).map((b) => ({
          value: String(b.id),
          label: localized(b.nameLt, b.nameEn),
        })),
      ]}
      value={branchId === null ? allBranches : String(branchId)}
      onChange={handleChange}
      allowDeselect={false}
      comboboxProps={{ width: 'max-content', position: 'bottom-end' }}
      className={classes.branch}
    />
  )
}

export default Topbar
