// Lithuanian text for the backend's MessageKeys (the ProblemDetails `detail`), until i18n in milestone 11.
export const messages: Record<string, string> = {
  'users.notFound': 'Naudotojas nerastas.',
  'users.cannotChangeOwnRole': 'Savo rolės pakeisti negalite.',
  'books.notFound': 'Knyga nerasta.',
  'books.inUse':
    'Šios knygos ištrinti negalima: ji turi egzempliorių arba su ja susieta pageidaujama knyga.',
  'books.isbnTaken': 'Knyga su tokiu ISBN kataloge jau yra.',
  'books.coverRequired':
    'Pasirinkite viršelį: įkelkite paveikslėlį, nurodykite nuorodą arba imkite iš Google Books.',
  'books.coverInvalid':
    'Viršelis turi būti JPG, PNG arba WebP paveikslėlis iki 2 MB, o nuoroda – prasidėti https://.',
  'books.coverNotFound':
    'Google Books šiam ISBN viršelio neturi. Įkelkite paveikslėlį arba nurodykite nuorodą.',
  'categories.notFound': 'Kategorija nerasta.',
  'categories.nameTaken': 'Kategorija tokiu pavadinimu jau yra.',
  'categories.inUse':
    'Šios kategorijos ištrinti negalima: joje yra knygų. Pirmiausia perkelkite jas į kitą kategoriją.',
  'branches.notFound': 'Padalinys nerastas.',
  'reservations.noFreeCopy':
    'Šiame padalinyje laisvų egzempliorių nėra. Galite stoti į eilę.',
  'reservations.copyTaken':
    'Paskutinį laisvą egzempliorių ką tik rezervavo kitas skaitytojas. Galite stoti į eilę.',
  'reservations.notFound': 'Rezervacija nerasta.',
  'reservations.notActive': 'Ši rezervacija jau nebegalioja.',
  'queue.copyAvailable':
    'Šiame padalinyje yra laisvas egzempliorius, jį galite rezervuoti.',
  'queue.notHeldAtBranch': 'Šiame padalinyje šios knygos nėra.',
  'queue.notFound': 'Vieta eilėje nerasta.',
  'holds.overdue':
    'Turite laiku negrąžintą knygą. Grąžinkite ją, tada galėsite imti ir rezervuoti knygų.',
  'holds.titleAlreadyHeld':
    'Šią knygą jau turite: ji jums paskolinta, rezervuota arba laukiate jos eilėje.',
  'holds.limitReached':
    'Pasiekėte didžiausią leidžiamą knygų skaičių (paskolos, rezervacijos ir vietos eilėje kartu).',
  'copies.notFound': 'Egzempliorius su tokiu kodu nerastas. Patikrinkite kodą.',
  'copies.inUse':
    'Šio egzemplioriaus ištrinti negalima: jis jau buvo skolintas arba rezervuotas. Jei jo nebėra, pažymėkite prarastu.',
  'copies.notLost': 'Šis egzempliorius nepažymėtas prarastu.',
  'loans.copyNotAvailable':
    'Šio egzemplioriaus dabar pasiskolinti negalima: jis paskolintas arba rezervuotas kitam skaitytojui.',
  'loans.otherCopyReserved':
    'Jums rezervuotas kitas šios knygos egzempliorius. Jo kodo pabaigą rasite puslapyje „Mano knygos“.',
  'loans.copyTaken': 'Šį egzempliorių ką tik paėmė kitas skaitytojas.',
  'loans.notYourLoan': 'Šio egzemplioriaus nesate pasiskolinę.',
  'loans.alreadyReturned':
    'Šis egzempliorius jau grąžintas ir laukia bibliotekininko patvirtinimo.',
  'loans.notFound': 'Paskola nerasta.',
  'loans.notActive': 'Ši paskola jau grąžinta.',
  'loans.overdue': 'Vėluojančios paskolos pratęsti negalima. Grąžinkite knygą.',
  'loans.extensionLimit': 'Paskolą galima pratęsti ne daugiau kaip 2 kartus.',
  'loans.queueWaiting':
    'Šios knygos laukia kitas skaitytojas, todėl paskolos pratęsti negalima.',
  'loans.notReturnPending':
    'Šis egzempliorius nelaukia grąžinimo patvirtinimo.',
  'loans.notOverdue': 'Ši paskola dar nevėluoja.',
  'loans.notMismatch':
    'Prarastu galima pažymėti tik grąžinimą, nepatvirtintą per 5 dienas.',
  'voting.roundClosed':
    'Balsavimas šiam mėnesiui baigtas, rezultatai netrukus.',
  'voting.itemNotOpen': 'Už šią knygą balsuoti nebegalima.',
  'wishlist.notFound': 'Pageidaujama knyga nerasta.',
  'wishlist.inUse':
    'Šios knygos ištrinti negalima: už ją jau balsuota. Galite ją redaguoti.',
  'wishlist.statusNotAllowed':
    'Šios būsenos nustatyti negalima. Būsena keičiama po vieną žingsnį: Laimėjo → Užsakyta → Bibliotekoje.',
  'books.isbnNotFound':
    'Pagal šį ISBN Google Books knygos nerado. Užpildykite laukus patys.',
  'books.lookupUnavailable':
    'Google Books šiuo metu nepasiekiamas. Užpildykite laukus patys arba bandykite vėliau.',
  'suggestions.notFound': 'Pasiūlymas nerastas.',
  'suggestions.alreadyReviewed': 'Šis pasiūlymas jau peržiūrėtas.',
}
