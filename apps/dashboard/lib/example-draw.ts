/** A whole number from 0 up to (not including) `limit`, each equally likely. */
export function randomBelow(
  limit: number,
  read: () => number = () => crypto.getRandomValues(new Uint32Array(1))[0]!,
): number {
  // Drop the uneven end of the range, which would favour low numbers.
  const fair = 2 ** 32 - (2 ** 32 % limit);
  let value = read();
  while (value >= fair) value = read();
  return value % limit;
}

/** Entry numbers that win the home page's example raffle, in drawn order. */
export function drawNumbers(
  entries: number,
  spots: number,
  below: (limit: number) => number = randomBelow,
): number[] {
  const left = Array.from({ length: entries }, (_, index) => index + 1);
  const drawn: number[] = [];
  while (drawn.length < spots && left.length > 0)
    drawn.push(left.splice(below(left.length), 1)[0]!);
  return drawn;
}
