import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';

/**
 * Sends a 6-digit OTP code to the user's email. Creates the auth.users row
 * if this email has never logged in before.
 */
export async function sendOtp(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
    },
  });
  if (error) throw error;
}

/**
 * Verifies the 6-digit OTP code. On success, the user is authenticated
 * and the session is persisted to localStorage by the Supabase client.
 */
export async function verifyOtp(email: string, code: string): Promise<User> {
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token: code,
    type: 'email',
  });
  if (error) throw error;
  if (!data.user) throw new Error('Verification succeeded but no user returned');
  return data.user;
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getCurrentSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

/**
 * Subscribe to auth state changes. Returns an unsubscribe function.
 */
export function onAuthChange(
  callback: (session: Session | null) => void
): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });
  return () => data.subscription.unsubscribe();
}
