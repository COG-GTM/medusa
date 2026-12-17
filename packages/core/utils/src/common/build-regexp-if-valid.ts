export function buildRegexpIfValid(str: string): RegExp | undefined {
  try {
    const m = str.match(/^([\/~@;%#'])(.*?)\1([gimsuy]*)$/)
    if (m) {
      return new RegExp(m[2], m[3])
    }
  } catch (e) {
    // Not a valid regular expression: fall through and return undefined
  }

  return
}
