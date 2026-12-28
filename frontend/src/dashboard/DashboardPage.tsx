import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Dashboard } from "../api/types";
import { today } from "../ui/format";
import { PageState } from "../ui/PageState";
import "./dashboard.css";
import { DealsWonChart } from "./DealsWonChart";
import { Figures } from "./Figures";
import { FollowUps } from "./FollowUps";
import { Funnel } from "./Funnel";
import { RecentActivity } from "./RecentActivity";
import { RevenueChart } from "./RevenueChart";

function useDashboard() {
  return useQuery({
    queryKey: ["/api/dashboard"],
    // The date is read on each load, as a page can stay open past midnight.
    queryFn: () => api<Dashboard>("GET", `/api/dashboard?today=${today()}`),
  });
}

export function DashboardPage() {
  const { data, error } = useDashboard();
  return (
    <>
      <h1>Dashboard</h1>
      {/* Also above figures that couldn't be reloaded, which may be out of date. */}
      {(error || !data) && (
        <PageState error={error} missingText="Page not found." />
      )}
      {data && (
        <div className="dashboard">
          <div className="panel sales">
            <Figures open={data.open} />
            <Funnel stages={data.funnel} />
          </div>
          <div className="charts">
            <RevenueChart months={data.months} />
            <DealsWonChart months={data.months} />
          </div>
          <div className="lists">
            <FollowUps activities={data.follow_ups} />
            <RecentActivity items={data.recent} />
          </div>
        </div>
      )}
    </>
  );
}
