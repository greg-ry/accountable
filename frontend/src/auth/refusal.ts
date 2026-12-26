// Whether the backend refused the last sign-in, so that the sign-in screen can say so.
let refused = false;

export const wasRefused = () => refused;

export function setRefused(value: boolean) {
  refused = value;
}
