import { Navigate, Route, Routes } from "react-router-dom";

import { AppShell } from "../components/AppShell";
import { ExpandedPaper } from "../features/expandedPaper/ExpandedPaper";

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="paper/models" element={<ExpandedPaper />} />
        {/* Paper trading is the only page; every other path, including old
            research links, lands on it. */}
        <Route path="*" element={<Navigate to="/paper/models" replace />} />
      </Route>
    </Routes>
  );
}
