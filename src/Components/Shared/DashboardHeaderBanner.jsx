import { useAuthState } from "react-firebase-hooks/auth";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarDays, faSun } from "@fortawesome/free-solid-svg-icons";
import auth from "../../Firebase/firebase.init";
import useAdmin from "../../hooks/useAdmin";

const DashboardHeaderBanner = () => {
  const [user] = useAuthState(auth);
  const [admin] = useAdmin(user);

  const displayName = user?.displayName || "User";
  const email = user?.email || "";
  const role = admin ? "Admin" : "Customer";

  const photoURL = user?.photoURL;

  const hour = new Date().getHours();

  const greeting =
    hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");

  const formattedDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <section className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-blue-800 px-5 py-7 text-white border border-slate-700 shadow-lg sm:px-8 sm:py-9">
      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[35px] border-white/5" />

      <div className="pointer-events-none absolute -bottom-28 right-40 h-64 w-64 rounded-full border-[35px] border-white/5" />

      <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        {/* Greeting Section */}
        <div className="min-w-0">
          <div className="mb-3 flex items-center gap-2 text-blue-200">
            <FontAwesomeIcon icon={faSun} />

            <span className="text-sm font-medium">{greeting}</span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            Welcome back, <span className="text-blue-300">{displayName}!</span>
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-relaxed text-blue-100/80 sm:text-base">
            Welcome to your dashboard. Manage and monitor your activities from
            one place.
          </p>

          {/* Current Date */}
          <div className="mt-5 flex items-center gap-2 text-sm text-blue-200">
            <FontAwesomeIcon icon={faCalendarDays} />
            <span>{formattedDate}</span>
          </div>
        </div>

        {/* User Profile */}
        <div className="flex shrink-0 items-center gap-4 rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm sm:min-w-64">
          {photoURL ? (
            <img
              src={photoURL}
              alt={displayName}
              className="h-14 w-14 shrink-0 rounded-full border-2 border-white/40 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white/30 bg-blue-500 text-xl font-bold text-white">
              {initials || "U"}
            </div>
          )}

          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-white">
              {displayName}
            </h3>

            <p className="mt-1 truncate text-xs text-blue-100/80">{email}</p>

            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-medium capitalize text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {role}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default DashboardHeaderBanner;
