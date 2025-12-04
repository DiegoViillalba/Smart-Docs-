'use client';

import Dashboard from "@/components/dashboard/dashboard";
import { UserProfileFetcher } from '@/components/dashboard/user-profile-fetcher';

export default function DashboardPage() {
    return (
        <UserProfileFetcher>
            {(userProfile) => <Dashboard userProfile={userProfile} />}
        </UserProfileFetcher>
    );
}
