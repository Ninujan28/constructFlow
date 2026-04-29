// User roles enum
export type UserRole = 'superadmin' | 'admin';

export type UserStatus = 'pending' | 'active' | 'suspended';

// Inventory status enum
export type InventoryStatus = 'available' | 'low_stock' | 'out_of_stock' | 'discontinued';

// Equipment status enum
export type EquipmentStatus = 'operational' | 'maintenance' | 'repair' | 'retired' | 'borrowed';

// Transaction types
export type TransactionType = 'in' | 'out' | 'adjustment';

// Maintenance types
export type MaintenanceType = 'routine' | 'repair' | 'inspection' | 'upgrade';

// Alert types
export type AlertType = 'info' | 'warning' | 'error' | 'success';

// Purchase order status
export type PurchaseOrderStatus = 'draft' | 'submitted' | 'approved' | 'ordered' | 'received' | 'cancelled';

export type BorrowAssetType = 'inventory' | 'equipment';

export type BorrowStatus = 'borrowed' | 'returned' | 'overdue';

// User interface
export interface IUser {
  _id: string;
  email: string;
  username: string;
  password?: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  lastLogin?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Category interface
export interface ICategory {
  _id: string;
  name: string;
  description?: string;
  slug: string;
  colorHex?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Supplier embedded in inventory item
export interface ISupplier {
  name: string;
  contactName?: string;
  email?: string;
  phone?: string;
  address?: string;
  price?: number;
  lastPurchaseDate?: Date;
}

// Inventory item interface
export interface IInventoryItem {
  _id: string;
  name: string;
  description?: string;
  categoryId: string | ICategory;
  sku: string;
  quantityAvailable: number;
  quantityTotal: number;
  unit: string;
  location?: string;
  status: InventoryStatus;
  minimumQuantity: number;
  unitCost?: number;
  suppliers: ISupplier[];
  purchaseDate?: Date;
  warrantyExpiry?: Date;
  lastInventoryCheck?: Date;
  createdBy: string | IUser;
  createdAt: Date;
  updatedAt: Date;
}

// Equipment interface
export interface IEquipment {
  _id: string;
  name: string;
  description?: string;
  serialNumber?: string;
  model?: string;
  manufacturer?: string;
  categoryId?: string | ICategory;
  status: EquipmentStatus;
  location?: string;
  purchaseDate?: Date;
  purchaseCost?: number;
  warrantyExpiry?: Date;
  lastMaintenance?: Date;
  nextMaintenance?: Date;
  createdBy: string | IUser;
  createdAt: Date;
  updatedAt: Date;
}

// Inventory transaction interface
export interface IInventoryTransaction {
  _id: string;
  itemId: string | IInventoryItem;
  type: TransactionType;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  reason?: string;
  performedBy: string | IUser;
  notes?: string;
  transactionDate: Date;
  createdAt: Date;
}

// Maintenance record interface
export interface IMaintenanceRecord {
  _id: string;
  equipmentId: string | IEquipment;
  type: MaintenanceType;
  description: string;
  cost?: number;
  performedBy: string | IUser;
  maintenanceDate: Date;
  nextMaintenanceDate?: Date;
  createdBy: string | IUser;
  createdAt: Date;
}

// Alert interface
export interface IAlert {
  _id: string;
  title: string;
  message: string;
  type: AlertType;
  targetRole?: UserRole;
  targetUser?: string | IUser;
  isRead: boolean;
  expiresAt?: Date;
  createdAt: Date;
}

// Activity log interface
export interface IActivityLog {
  _id: string;
  userId: string | IUser;
  userEmail: string;
  action: string;
  collection: string;
  documentId?: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
}

// Purchase order item
export interface IPurchaseOrderItem {
  inventoryItemId?: string | IInventoryItem;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

// Purchase order interface
export interface IPurchaseOrder {
  _id: string;
  poNumber: string;
  supplierName: string;
  supplierContact?: string;
  items: IPurchaseOrderItem[];
  status: PurchaseOrderStatus;
  totalAmount: number;
  requestedBy: string | IUser;
  approvedBy?: string | IUser;
  orderDate?: Date;
  expectedDelivery?: Date;
  receivedDate?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IBorrowRecord {
  _id: string;
  assetType: BorrowAssetType;
  inventoryItemId?: string | IInventoryItem;
  equipmentId?: string | IEquipment;
  borrowerName: string;
  borrowerRollId: string;
  quantity?: number;
  status: BorrowStatus;
  borrowedAt: Date;
  dueAt?: Date;
  returnedAt?: Date;
  notes?: string;
  processedBy: string | IUser;
  createdAt: Date;
  updatedAt: Date;
}

// Dashboard stats interface
export interface IDashboardStats {
  inventory: {
    total: number;
    lowStock: number;
    outOfStock: number;
    totalValue: number;
  };
  equipment: {
    total: number;
    operational: number;
    maintenanceDue: number;
    repair: number;
  };
  users: {
    total: number;
    active: number;
  };
  purchases: {
    pending: number;
    thisMonth: number;
  };
  recentActivity: IActivityLog[];
  alerts: IAlert[];
}

// API Response types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Pagination
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Session user type for NextAuth
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}
