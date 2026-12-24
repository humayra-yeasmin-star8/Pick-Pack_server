export type AdminRole = "customer" | "store_manager" | "admin";
export type AccountStatus = "active" | "blocked";

export interface Pagination {
  page: number;
  pageSize: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PagedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: AccountStatus;
  image: string | null;
  emailVerified: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AdminStore {
  id: string;
  ownerUserId: string;
  ownerName: string | null;
  name: string;
  slug: string | null;
  email: string | null;
  phone: string | null;
  status: string;
  isActive: boolean;
  createdAt: string | null;
}

export interface AdminProduct {
  id: string;
  name: string;
  description: string;
  storeId: string;
  storeName: string | null;
  categoryId: string;
  categoryName: string | null;
  price: number;
  stockQuantity: number;
  unit: string;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string | null;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string | null;
  customerEmail: string | null;
  storeId: string;
  storeName: string | null;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  finalTotal: number;
  currency: string;
  itemCount: number;
  placedAt: string | null;
  createdAt: string | null;
}

export interface AdminOrderDetail extends AdminOrder {
  items: Array<{
    productId: string;
    name: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  pricing: {
    subtotal: number;
    discountTotal: number;
    deliveryCharge: number;
    finalTotal: number;
    currency: string;
  };
  deliveryAddress: Record<string, unknown> | null;
  statusHistory: Array<{
    status: string;
    at: string | null;
    role: string | null;
    note: string | null;
  }>;
}

export interface AdminTransaction {
  id: string;
  transactionId: string;
  orderId: string;
  orderNumber: string | null;
  customerId: string;
  customerName: string | null;
  customerEmail: string | null;
  amount: number;
  currency: string;
  status: string;
  gateway: string;
  createdAt: string | null;
  paidAt: string | null;
}

export interface DashboardSummary {
  totals: {
    customers: number;
    managers: number;
    stores: number;
    products: number;
    orders: number;
    pendingOrders: number;
    deliveredOrders: number;
    revenue: number;
    paidTransactions: number;
  };
  ordersByStatus: Array<{ status: string; count: number }>;
  revenueByMonth: Array<{
    month: string;
    label: string;
    revenue: number;
    orders: number;
  }>;
  recentOrders: AdminOrder[];
}

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: AccountStatus;
  image: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}
