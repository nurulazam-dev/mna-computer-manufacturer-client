import { faClipboardUser, faComments } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useQuery } from "react-query";
import { BASE_URL } from "../../../config";

const UserStatsCards = () => {
  const { data: myOrders, isLoading: ordersLoading } = useQuery(
    "myOrders",
    () =>
      fetch(`${BASE_URL}/orders`, {
        headers: {
          authorization: `Bearer ${localStorage.getItem("accessToken")}`,
        },
      }).then((res) => res.json()),
  );

  const { data: myReviews, isLoading: reviewsLoading } = useQuery(
    "myReviews",
    () => fetch(`${BASE_URL}/reviews`).then((res) => res.json()),
  );

  const cards = [
    // {
    //   title: "Total Products",
    //   value: products?.meta?.total ?? 0,
    //   icon: faComputer,
    //   iconBg: "bg-blue-50",
    //   iconColor: "text-blue-600",
    //   accent: "border-l-blue-500",
    // },

    {
      title: "Total Orders",
      value: myOrders?.meta?.total ?? 0,
      icon: faClipboardUser,
      iconBg: "bg-violet-50",
      iconColor: "text-violet-600",
      accent: "border-l-violet-500",
    },
    {
      title: "Total Reviews",
      value: myReviews?.meta?.total ?? 0,
      icon: faComments,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
      accent: "border-l-emerald-500",
    },
  ];

  const isLoading = ordersLoading || reviewsLoading;

  return (
    <section>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.title}
            className={`rounded-lg border border-slate-700 border-l-4 ${card.accent} bg-slate-950 p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md`}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-100">
                  {card.title}
                </p>

                {isLoading ? (
                  <div className="mt-3 h-8 w-20 animate-pulse rounded-md bg-slate-100" />
                ) : (
                  <h3 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
                    {Number(card.value).toLocaleString()}
                  </h3>
                )}
              </div>

              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
              >
                <FontAwesomeIcon
                  icon={card.icon}
                  className={`text-xl ${card.iconColor}`}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default UserStatsCards;
