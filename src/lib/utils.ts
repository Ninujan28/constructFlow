import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(date: Date | string | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCurrency(amount: number | undefined): string {
  if (amount === undefined || amount === null) return '-';
  return `Rs. ${amount.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateSKU(prefix: string = 'INV'): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

export function generatePONumber(): string {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `PO-${year}${month}-${random}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    // Inventory statuses
    available: 'bg-green-100 text-green-800',
    low_stock: 'bg-yellow-100 text-yellow-800',
    out_of_stock: 'bg-red-100 text-red-800',
    discontinued: 'bg-gray-100 text-gray-800',
    // Equipment statuses
    operational: 'bg-green-100 text-green-800',
    maintenance: 'bg-blue-100 text-blue-800',
    repair: 'bg-orange-100 text-orange-800',
    retired: 'bg-gray-100 text-gray-800',
    borrowed: 'bg-indigo-100 text-indigo-800',
    // User statuses
    active: 'bg-green-100 text-green-800',
    pending: 'bg-yellow-100 text-yellow-800',
    suspended: 'bg-red-100 text-red-800',
    // Purchase order statuses
    draft: 'bg-gray-100 text-gray-800',
    submitted: 'bg-blue-100 text-blue-800',
    approved: 'bg-green-100 text-green-800',
    ordered: 'bg-purple-100 text-purple-800',
    received: 'bg-green-100 text-green-800',
    cancelled: 'bg-red-100 text-red-800',
    // Alert types
    info: 'bg-blue-100 text-blue-800',
    warning: 'bg-yellow-100 text-yellow-800',
    error: 'bg-red-100 text-red-800',
    success: 'bg-green-100 text-green-800',
    // Borrow statuses
    overdue: 'bg-red-100 text-red-800',
    returned: 'bg-green-100 text-green-800',
  };
  return colors[status] || 'bg-gray-100 text-gray-800';
}

export function getTransactionTypeColor(type: string): string {
  const colors: Record<string, string> = {
    in: 'bg-green-100 text-green-800',
    out: 'bg-red-100 text-red-800',
    adjustment: 'bg-blue-100 text-blue-800',
  };
  return colors[type] || 'bg-gray-100 text-gray-800';
}

// Role hierarchy for permission checks
const roleHierarchy: Record<string, number> = {
  superadmin: 100,
  admin: 80,
};

export function hasPermission(userRole: string, requiredRole: string): boolean {
  return (roleHierarchy[userRole] || 0) >= (roleHierarchy[requiredRole] || 0);
}

export function canAccessRoute(userRole: string, route: string): boolean {
  const routePermissions: Record<string, string[]> = {
    '/dashboard': ['admin', 'superadmin'],
    '/inventory': ['admin', 'superadmin'],
    '/equipment': ['admin', 'superadmin'],
    '/users': ['superadmin'],
    '/categories': ['admin', 'superadmin'],
    '/purchases': ['admin', 'superadmin'],
    '/borrowings': ['admin', 'superadmin'],
    '/reports': ['admin', 'superadmin'],
    '/alerts': ['admin', 'superadmin'],
    '/profile': ['admin', 'superadmin'],
  };

  const allowedRoles = routePermissions[route] || [];
  return allowedRoles.includes(userRole);
}
