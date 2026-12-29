import type { LucideIcon } from 'lucide-react';

export type UserRole = 'customer' | 'merchant' | 'admin';

export interface NavItem {
  label: string;
  shortLabel?: string;
  to: string;
  icon: LucideIcon;
  badge?: string;
  end?: boolean;
  mobilePrimary?: boolean;
}

export interface PortalMeta {
  role: UserRole;
  title: string;
  subtitle: string;
  badgeLabel: string;
  settingsTo: string;
  navItems: NavItem[];
}
