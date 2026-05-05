'use server';

import { signOut } from '@falcon/auth';

export async function signOutAction() {
  await signOut({ redirectTo: '/' });
}
