// One rule for the website, admin preview, and outgoing NHE listing tags.
export const isQuickPossession = (possession: unknown): boolean =>
  typeof possession === 'string' && /^Quick\s+Possession:\s*Stage\s+(?:1[5-9]|20)$/i.test(possession.trim());
