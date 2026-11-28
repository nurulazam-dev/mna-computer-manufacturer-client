// import {
//   faClipboardUser,
//   faComments,
//   faComputer,
//   faUsers,
// } from "@fortawesome/free-solid-svg-icons";
// import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
// import { useQuery } from "react-query";
// import Loading from "../../Shared/Loading";
// import { BASE_URL } from "../../../config";

// const AnalysisCards = () => {
//   // products
//   const { data: products, isLoading } = useQuery("products", () =>
//     fetch(`${BASE_URL}/products`).then((res) => res.json()),
//   );

//   //   order
//   const { data: orders } = useQuery("orders", () =>
//     fetch(`${BASE_URL}/orders`, {
//       headers: {
//         authorization: `Bearer ${localStorage.getItem("accessToken")}`,
//       },
//     }).then((res) => res.json()),
//   );

//   //   review
//   const { data: reviews } = useQuery("reviews", () =>
//     fetch(`${BASE_URL}/reviews`).then((res) => res.json()),
//   );

//   //   user
//   const { data: users } = useQuery("users", () =>
//     fetch(`${BASE_URL}/users`, {
//       headers: {
//         authorization: `Bearer ${localStorage.getItem("accessToken")}`,
//       },
//     }).then((res) => res.json()),
//   );

//   if (isLoading) {
//     return <Loading />;
//   }

//   return (
//     <section className="mb-7">
//       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
//         {/* card-1 */}
//         <div className="border rounded bg-blue-700 text-white px-3 py-4">
//           <div className="flex justify-between mb-5 text-[22px]">
//             <h4 className="text-[20px]">Total Products</h4>
//             <FontAwesomeIcon icon={faComputer} />
//           </div>
//           <h3 className="font-bold text-[24px]">{products?.meta?.total} +</h3>
//         </div>
//         {/* card-2 */}
//         <div className="border rounded bg-orange-600 text-white px-3 py-4">
//           <div className="flex justify-between mb-5 text-[22px]">
//             <h4 className="text-[20px]">Registered Users</h4>
//             <FontAwesomeIcon icon={faUsers} />
//           </div>
//           <h3 className="font-bold text-[24px]">{users?.meta?.total} +</h3>
//         </div>
//         {/* card-3 */}
//         <div className="border rounded bg-violet-600 text-white px-3 py-4">
//           <div className="flex justify-between mb-5 text-[22px]">
//             <h4 className="text-[20px]">Total Orders</h4>
//             <FontAwesomeIcon icon={faClipboardUser} />
//           </div>
//           <h3 className="font-bold text-[24px]">{orders?.meta?.total} +</h3>
//         </div>
//         {/* card-4 */}
//         <div className="border rounded bg-sky-700 text-white px-3 py-4">
//           <div className="flex justify-between mb-5 text-[22px]">
//             <h4 className="text-[20px]">Total Reviews</h4>
//             <FontAwesomeIcon icon={faComments} />
//           </div>
//           <h3 className="font-bold text-[24px]">{reviews?.meta?.total} +</h3>
//         </div>
//       </div>
//     </section>
//   );
// };

// export default AnalysisCards;

import {
  faClipboardUser,
  faComments,
  faComputer,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useQuery } from "react-query";
import { BASE_URL } from "../../../config";

const AnalysisCards = () => {
  // Products
  const { data: products, isLoading: productsLoading } = useQuery(
    "products",
    () => fetch(`${BASE_URL}/products`).then((res) => res.json()),
  );

  // Orders
  const { data: orders, isLoading: ordersLoading } = useQuery("orders", () =>
    fetch(`${BASE_URL}/orders`, {
      headers: {
        authorization: `Bearer ${localStorage.getItem("accessToken")}`,
      },
    }).then((res) => res.json()),
  );

  // Reviews
  const { data: reviews, isLoading: reviewsLoading } = useQuery("reviews", () =>
    fetch(`${BASE_URL}/reviews`).then((res) => res.json()),
  );

  // Users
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
            className={`rounded-2xl border border-slate-200 border-l-4 ${card.accent} bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md`}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  {card.title}
                </p>

                {isLoading ? (
                  <div className="mt-3 h-8 w-20 animate-pulse rounded-md bg-slate-100" />
                ) : (
                  <h3 className="mt-2 text-3xl font-bold tracking-tight text-slate-800">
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

            {/* <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="text-xs font-medium text-slate-400">
                Overall count
              </p>
            </div> */}
          </div>
        ))}
      </div>
    </section>
  );
};

export default AnalysisCards;
