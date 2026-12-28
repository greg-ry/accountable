/** Names the browser's tab. React puts it in the head, ahead of the one in index.html. */
export function PageTitle({ page }: { page: string }) {
  return <title>{`${page}, Accountable`}</title>;
}
