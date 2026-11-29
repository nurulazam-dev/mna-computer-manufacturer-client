import BarChart from "./BarChart";
import Calender from "./Calender";
import "./AdminDashboard.css";
import DashboardHeaderBanner from "../../Shared/DashboardHeaderBanner";
import AdminStatsCards from "./AdminStatsCards";
import PageTitle from "../../Shared/PageTitle";

const AdminDashboard = () => {
  <PageTitle title="Admin Dashboard"></PageTitle>;

  return (
    <section className="admin-dashboard w-full min-w-0 space-y-6">
      <DashboardHeaderBanner />
      <AdminStatsCards />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 rounded-lg border border-slate-700 bg-slate-950 p-5 shadow-sm xl:col-span-1">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-50">Calendar</h2>
            <p className="mt-1 text-sm text-slate-400">
              Select a date to view your schedule.
            </p>
          </div>
          <Calender />
        </div>

        <div className="min-w-0 rounded-lg border border-slate-700 bg-slate-950 p-5 shadow-sm xl:col-span-2">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-50">
              Business Analytics
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Monthly overview of registrations, orders and reviews.
            </p>
          </div>

          <BarChart />
        </div>
      </div>
    </section>
  );
};

export default AdminDashboard;
