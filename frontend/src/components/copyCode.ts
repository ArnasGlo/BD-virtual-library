// Same alphabet as CopyCode in the backend: no 0/O or 1/I.
const copyCodePattern = /^[2-9A-HJ-NP-Z]{16}$/

// Labels print the code in groups of 4 and people type it in lower case; the backend normalises the same way.
export function normalizeCode(raw: string) {
  return raw.replace(/[\s-]/g, '').toUpperCase()
}

// As printed on the label, for people comparing it by eye: K7QX-2ABC-3DEF-4GHJ.
export function formatCopyCode(code: string) {
  return code.match(/.{1,4}/g)?.join('-') ?? code
}

// Any other QR code (a web link, a poster) is rejected before asking the server.
export function isCopyCode(code: string) {
  return copyCodePattern.test(code)
}
