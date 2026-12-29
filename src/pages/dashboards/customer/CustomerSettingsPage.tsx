import { AccountProfileCard } from '../../../components/layout/AccountProfileCard';
import { PageHeader } from '../../../components/layout/PageHeader';

/**
 * Customer Account Settings page.
 */
export function CustomerSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Account Settings"
        description="Update your display name, inspect your account role, or sign out."
        badge="Customer"
      />

      <AccountProfileCard />
    </div>
  );
}
