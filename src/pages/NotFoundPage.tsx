import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Navbar } from '../components/layout/Navbar';
import { buttonClasses } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';

/**
 * Fallback view for unmatched routes.
 */
export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F5F7FC] text-[#171923]">
      <Navbar />
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-16 sm:px-6">
        <EmptyState
          className="w-full"
          icon={Compass}
          badge="404"
          title="Page not found"
          description="The route you requested does not exist in this STAMPIFY build."
          action={
            <Link to="/" className={buttonClasses('primary', 'md')}>
              Return to landing page
            </Link>
          }
        />
      </main>
    </div>
  );
}
