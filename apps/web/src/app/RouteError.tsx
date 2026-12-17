import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { useLang } from "../shared/i18n";

/** Shown in place of a route that threw: an unknown lesson id (404 from its loader) or a crash. */
export function RouteError() {
  const error = useRouteError();
  const { t } = useLang();
  const message = isRouteErrorResponse(error) ? String(error.data)
    : error instanceof Error ? error.message : String(error);
  return (
    <div className="card">
      <p className="error start">{message}</p>
      <Link className="btn" to="/">{t("go_home")}</Link>
    </div>
  );
}

/** At the root there is no header or <main> around the error, so it brings its own. */
export const RootError = () => <main><RouteError /></main>;
