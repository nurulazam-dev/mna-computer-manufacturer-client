// import {
//   BarElement,
//   CategoryScale,
//   Chart as ChartJS,
//   Legend,
//   LinearScale,
//   Tooltip,
// } from "chart.js";
// import { Bar } from "react-chartjs-2";

// ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

// const BarChart = () => {
//   const data = {
//     labels: ["February", "March", "April", "May"],
//     datasets: [
//       {
//         label: "Register",
//         data: [10, 7, 10, 15],
//         backgroundColor: "aqua",
//         borderColor: "black",
//         borderWidth: 1,
//       },
//       {
//         label: "Orders",
//         data: [5, 10, 7, 9],
//         backgroundColor: "green",
//         borderColor: "black",
//         borderWidth: 1,
//       },
//       {
//         label: "Reviews",
//         data: [3, 8, 5, 10],
//         backgroundColor: "blue",
//         borderColor: "black",
//         borderWidth: 1,
//       },
//     ],
//   };
//   const options = {};

//   return (
//     <section className="">
//       <Bar options={options} data={data} />
//     </section>
//   );
// };

// export default BarChart;

import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const BarChart = () => {
  const data = {
    labels: ["February", "March", "April", "May"],
    datasets: [
      {
        label: "Register",
        data: [10, 7, 10, 15],
        backgroundColor: "#3B82F6",
        hoverBackgroundColor: "#2563EB",
        borderRadius: 6,
        borderSkipped: false,
        maxBarThickness: 32,
      },
      {
        label: "Orders",
        data: [5, 10, 7, 9],
        backgroundColor: "#10B981",
        hoverBackgroundColor: "#059669",
        borderRadius: 6,
        borderSkipped: false,
        maxBarThickness: 32,
      },
      {
        label: "Reviews",
        data: [3, 8, 5, 10],
        backgroundColor: "#8B5CF6",
        hoverBackgroundColor: "#7C3AED",
        borderRadius: 6,
        borderSkipped: false,
        maxBarThickness: 32,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,

    interaction: {
      mode: "index",
      intersect: false,
    },

    plugins: {
      legend: {
        position: "top",
        align: "end",
        labels: {
          usePointStyle: true,
          pointStyle: "circle",
          boxWidth: 8,
          boxHeight: 8,
          padding: 20,
          color: "#64748B",
          font: {
            size: 12,
            weight: "500",
          },
        },
      },

      tooltip: {
        backgroundColor: "#1E293B",
        titleColor: "#FFFFFF",
        bodyColor: "#CBD5E1",
        padding: 12,
        cornerRadius: 8,
        displayColors: true,
        usePointStyle: true,
      },
    },

    scales: {
      x: {
        grid: {
          display: false,
        },
        border: {
          display: false,
        },
        ticks: {
          color: "#64748B",
          font: {
            size: 12,
          },
        },
      },

      y: {
        beginAtZero: true,
        border: {
          display: false,
          // dash: [1, 8],
        },
        // grid: {
        //   color: "#F1F5F9",
        //   drawTicks: false,
        // },
        ticks: {
          precision: 0,
          stepSize: 5,
          padding: 10,
          color: "#94A3B8",
          font: {
            size: 11,
          },
        },
      },
    },
  };

  return (
    <div className="relative h-[300px] w-full sm:h-[350px]">
      <Bar data={data} options={options} />
    </div>
  );
};

export default BarChart;
