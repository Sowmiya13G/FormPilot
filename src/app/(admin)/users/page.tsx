import React, { Suspense } from 'react';
import UserListClient from '@/features/users/UserListClient';
import { loadUsers } from '@/features/users/server';

async function UsersDataLoader() {
  const users = await loadUsers();

  return <UserListClient initialUsers={users} />;
}

export default function UsersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
          <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        </div>
      }
    >
      <UsersDataLoader />
    </Suspense>
  );
}
