import { Link } from "react-router";
import { PageTitle } from "./PageTitle";

export function NotFoundPage() {
  return (
    <>
      <PageTitle page="Page not found" />
      <h1>Page not found.</h1>
      <p>
        <Link to="/">Go to the home page</Link>
      </p>
    </>
  );
}
