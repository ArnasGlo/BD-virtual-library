// Lithuanian text for the backend's MessageKeys (the ProblemDetails `detail`), until i18n in milestone 11.
export const messages: Record<string, string> = {
  'users.notFound': 'Naudotojas nerastas.',
  'users.cannotChangeOwnRole': 'Savo rolės pakeisti negalite.',
  'books.notFound': 'Knyga nerasta.',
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
    'Turite laiku negrąžintą knygą. Grąžinkite ją, tada galėsite rezervuoti.',
  'holds.titleAlreadyHeld':
    'Šią knygą jau esate rezervavę arba laukiate jos eilėje.',
  'holds.limitReached':
    'Pasiekėte didžiausią leidžiamą knygų skaičių (paskolos, rezervacijos ir vietos eilėje kartu).',
}
