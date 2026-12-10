import { useEffect } from "react";
import {
  Navigate,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { cn } from "@/lib/utils";
import { OperationBanner } from "./OperationBanner";
import { ReportsView } from "./ReportsView";
import { StartView } from "./StartView";
import { TodayView } from "./TodayView";
import { useOperation } from "./useOperation";

const TABS = [
  { to: "/paper", label: "Today", end: true },
  { to: "/paper/start", label: "Start a trial", end: false },
  { to: "/paper/reports", label: "Reports", end: false },
] as const;

/** Paper trading: Today (default), Start a trial and Reports. */
export function ExpandedPaper() {
  const operation = useOperation();
  const navigate = useNavigate();

  // Show a newly created trial on Today as soon as the backend reports it.
  const createdId =
    operation.op?.kind === "start" ? operation.op.trialId : undefined;
  useEffect(() => {
    if (createdId) navigate(`/paper?session=${createdId}`, { replace: true });
  }, [createdId, navigate]);

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-4">
      <header className="space-y-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Paper trading
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pretend money only — no real orders.
          </p>
        </div>
        <nav
          aria-label="Paper trading sections"
          className="flex w-full gap-1 overflow-x-auto rounded-lg border bg-muted/40 p-1 sm:w-fit"
        >
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                cn(
                  "flex-1 whitespace-nowrap rounded-md px-4 py-2 text-center text-sm font-medium transition-colors sm:flex-none",
                  isActive
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <OperationBanner operation={operation} />

      <Routes>
        <Route index element={<TodayView operation={operation} />} />
        <Route path="start" element={<StartView operation={operation} />} />
        <Route path="reports" element={<ReportsView operation={operation} />} />
        <Route path="models" element={<LegacyRedirect />} />
        <Route path="*" element={<Navigate to="/paper" replace />} />
      </Routes>
    </div>
  );
}

/** Older links used /paper/models with ?start=1 or ?tab=setup for the start steps. */
function LegacyRedirect() {
  const [params] = useSearchParams();
  const start = params.get("start") === "1" || params.get("tab") === "setup";
  params.delete("start");
  params.delete("tab");
  const query = params.toString();
  return (
    <Navigate
      to={`/paper${start ? "/start" : ""}${query ? `?${query}` : ""}`}
      replace
    />
  );
}
