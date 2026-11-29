import { Route, Routes } from "react-router-dom";

// Authentication
import RequireAdmin from "../Components/Login/RequireAdmin";
import RequireAuth from "../Components/Login/RequireAuth";

// Dashboard Components
import AddAProduct from "../Components/Dashboard/AddAProduct";
import AddAReview from "../Components/Dashboard/AddAReview";
import MakeAdminPanel from "../Components/Dashboard/MakeAdmin/MakeAdminPanel";
import ManageAllOrders from "../Components/Dashboard/ManageAllOrders/ManageAllOrders";
import ManageProducts from "../Components/Dashboard/ManageProducts/ManageProducts";
import MyOrders from "../Components/Dashboard/MyOrders";
import MyProfile from "../Components/Dashboard/MyProfile";
import Payment from "../Components/Dashboard/Payment";
import AdminDashboard from "../Components/Dashboard/AdminDashboard/AdminDashboard";
import UserDashboard from "../Components/Dashboard/UserDashboard/UserDashboard";

// Home Components
import ProductDetails from "../Components/Home/ProductDetails";

// Pages
import AllProduct from "../Pages/AllProduct";
import Blogs from "../Pages/Blogs";
import Home from "../Pages/Home";
import Login from "../Pages/Login";
import NotFound from "../Pages/NotFound";
import Register from "../Pages/Register";

// Layouts
import AuthLayout from "../layouts/AuthLayout";
import DashboardLayout from "../layouts/DashboardLayout";

const AppRoutes = () => {
  return (
    <Routes>
      {/* ==================== Public Routes ==================== */}

      <Route
        path="/"
        element={
          <AuthLayout>
            <Home />
          </AuthLayout>
        }
      />

      <Route
        path="/home"
        element={
          <AuthLayout>
            <Home />
          </AuthLayout>
        }
      />

      <Route
        path="/products"
        element={
          <AuthLayout>
            <AllProduct />
          </AuthLayout>
        }
      />

      <Route
        path="/blogs"
        element={
          <AuthLayout>
            <Blogs />
          </AuthLayout>
        }
      />

      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* ==================== Product Routes ==================== */}

      <Route
        path="/product/purchase/:purchaseId"
        element={
          <RequireAuth>
            <ProductDetails />
          </RequireAuth>
        }
      />

      {/* ==================== User Dashboard ==================== */}

      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <DashboardLayout />
          </RequireAuth>
        }
      >
        <Route index element={<UserDashboard />} />

        <Route path="profile" element={<MyProfile />} />

        <Route path="myOrders" element={<MyOrders />} />

        <Route path="addReview" element={<AddAReview />} />

        <Route path="payment/:payForId" element={<Payment />} />
      </Route>

      {/* ==================== Admin Dashboard ==================== */}

      <Route
        path="/admin/dashboard"
        element={
          <RequireAuth>
            <RequireAdmin>
              <DashboardLayout />
            </RequireAdmin>
          </RequireAuth>
        }
      >
        <Route index element={<AdminDashboard />} />

        <Route path="profile" element={<MyProfile />} />

        <Route path="manage-users" element={<MakeAdminPanel />} />

        <Route path="add-product" element={<AddAProduct />} />

        <Route path="manage-products" element={<ManageProducts />} />

        <Route path="manage-orders" element={<ManageAllOrders />} />
      </Route>

      {/* ==================== Not Found ==================== */}

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default AppRoutes;
