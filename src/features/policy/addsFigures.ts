/**
 * Whether a paper's line of figures says something its text does not: when
 * the standfirst already quotes every number ("inflation at 4.49 % against an
 * objective of 2.0 %"), printing them again underneath is the same sentence twice.
 */
export function addsFigures(evidence: string, standfirst: string): boolean {
  const numbers = evidence.match(/\d+(?:\.\d+)?/g) ?? []
  return numbers.length === 0 ? evidence.trim().length > 0 && !standfirst.includes(evidence.trim()) : numbers.some((n) => !standfirst.includes(n))
}
