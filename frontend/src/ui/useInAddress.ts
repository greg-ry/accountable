import { useSearchParams } from "react-router";

/**
 * A choice kept in the address, such as "?status=lead", so that Back, a refresh
 * and a shared link keep it. Empty when it isn't there. A change adds no step for Back.
 */
export function useInAddress(name: string): [string, (value: string) => void] {
  const [choices, setChoices] = useSearchParams();
  const choose = (value: string) =>
    setChoices(
      (now) => {
        if (value) now.set(name, value);
        else now.delete(name);
        return now;
      },
      { replace: true },
    );
  return [choices.get(name) ?? "", choose];
}
