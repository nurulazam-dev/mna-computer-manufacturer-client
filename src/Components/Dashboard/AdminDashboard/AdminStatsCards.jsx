import {
  faClipboardUser,
  faComments,
  faComputer,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useQuery } from "react-query";
import { BASE_URL } from "../../../config";

const AdminStatsCards = () => {
  const { data: products, isLoading: productsLoading } = useQuery(
    "products",
    () => fetch(`${BASE_URL}/products`).then((res) => res.json()),
  );

  const { data: orders, isLoading: ordersLoading } = useQuery("orders", () =>
    fetch(`${BASE_URL}/orders`, {
      headers: {
        authorization: `Bearer ${localStorage.getItem("accessToken")}`,
      },
    }).then((res) => res.json()),
  );

  const { data: reviews, isLoading: reviewsLoading } = useQuery("reviews", () =>
    fetch(`${BASE_URL}/reviews`).then((res) => res.json()),
  );

  const { data: users, isLoading: usersLoading } = useQuery("users", () =>
    fetch(`${BASE_URL}/users`, {
      headers: {
        authorization: `Bearer ${localStorage.getItem("accessToken")}`,
      },
    }).then((res) => res.json()),
  );

  const cards = [
    {
      title: "Total Products",
      value: products?.meta?.total ?? 0,
      icon: faComputer,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
      accent: "border-l-blue-500",
    },
    {
      title: "Registered Users",
      value: users?.meta?.total ?? 0,
      icon: faUsers,
      iconBg: "bg-orange-50",
      iconColor: "text-orange-600",
      accent: "border-l-orange-500",
    },
    {
      title: "Total Orders",
      value: orders?.meta?.total ?? 0,
      icon: faClipboardUser,
      iconBg: "bg-violet-50",
      iconColor: "text-violet-600",
      accent: "border-l-violet-500",
    },
    {
      title: "Total Reviews",
      value: reviews?.meta?.total ?? 0,
      icon: faComments,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
      accent: "border-l-emerald-500",
    },
  ];

  const isLoading =
    productsLoading || ordersLoading || reviewsLoading || usersLoading;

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

export default AdminStatsCards;
