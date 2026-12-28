import type { LucideIcon } from 'lucide-react';

export type UserRole = 'customer' | 'merchant' | 'admin';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  badge?: string;
  disabled?: boolean;
  end?: boolean;
}

export interface PortalMeta {
  role: UserRole;
  title: string;
  subtitle: string;
  badgeLabel: string;
  navItems: NavItem[];
}
