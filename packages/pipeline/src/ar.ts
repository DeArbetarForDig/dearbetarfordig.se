/** Years from `från` through the current one, as strings: årSedan(2023) → ['2023', …]. */
export function årSedan(från: number, nu = new Date()): string[] {
  return Array.from({ length: nu.getFullYear() - från + 1 }, (_, i) => String(från + i))
}
