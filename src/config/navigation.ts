import {
  Activity,
  Award,
  Building2,
  Compass,
  CreditCard,
  LayoutDashboard,
  QrCode,
  ScanLine,
  Settings,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react';
import type { PortalMeta, UserRole } from '../types/navigation';

export const PORTAL_CONFIG: Record<UserRole, PortalMeta> = {
  customer: {
    role: 'customer',
    title: 'Customer Portal',
    subtitle: 'Digital cards, stamps & rewards',
    badgeLabel: 'Customer',
    navItems: [
      { label: 'Overview', to: '/customer', icon: LayoutDashboard, end: true },
      { label: 'My Stamp Cards', to: '/customer', icon: CreditCard, badge: 'Live', end: true },
      { label: 'Discover Shops', to: '/customer', icon: Compass, badge: 'Live', end: true },
      { label: 'My QR Pass', to: '/customer', icon: QrCode, badge: 'Live', end: true },
      { label: 'Rewards', to: '/customer', icon: Award, badge: 'Live', end: true },
    ],
  },
  merchant: {
    role: 'merchant',
    title: 'Merchant Portal',
    subtitle: 'Programs, QR scanner & redemptions',
    badgeLabel: 'Merchant',
    navItems: [
      { label: 'Overview', to: '/merchant', icon: LayoutDashboard, end: true },
      { label: 'Shop & Programmes', to: '/merchant', icon: Store, badge: 'Live', end: true },
      { label: 'Scan & Stamp', to: '/merchant', icon: ScanLine, badge: 'Live', end: true },
      { label: 'Customers', to: '/merchant', icon: Users, badge: 'Next', disabled: true },
      { label: 'Shop Settings', to: '/merchant', icon: Settings, badge: 'Live', end: true },
    ],
  },
  admin: {
    role: 'admin',
    title: 'Admin Console',
    subtitle: 'Platform oversight & governance',
    badgeLabel: 'Admin',
    navItems: [
      { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
      { label: 'Shop Moderation', to: '/admin', icon: ShieldCheck, badge: 'Live', end: true },
      { label: 'Moderation Logs', to: '/admin', icon: Activity, badge: 'Live', end: true },
      { label: 'Registered Shops', to: '/admin', icon: Building2, badge: 'Live', end: true },
      { label: 'Users & Roles', to: '/admin', icon: Users, badge: 'Next', disabled: true },
    ],
  },
};
