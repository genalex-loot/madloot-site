import { getAuthRedirectUrl } from './config.js';
import { getSupabaseClient } from './catalog.js';

export function validateEmail(email) {
  const e = email.trim().toLowerCase();
  if (!e) return 'Email is required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Enter a valid email';
  return null;
}

export function validatePassword(password, confirm) {
  if (!password) return 'Password is required';
  if (password.length < 8) return 'Use at least 8 characters';
  if (confirm !== undefined && password !== confirm) return 'Passwords do not match';
  return null;
}

function toAuthUser(user) {
  return {
    id: user.id,
    email: (user.email ?? '').toLowerCase(),
    createdAt: user.created_at,
    emailConfirmed: Boolean(user.email_confirmed_at),
  };
}

export function friendlyAuthError(error) {
  const message = (error?.message ?? '').toLowerCase();
  const code = error?.code ?? '';
  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
    return 'Confirm your email first — check your inbox for a Mad Loot link.';
  }
  if (code === 'user_already_exists' || message.includes('already registered') || message.includes('already been registered')) {
    return 'An account with that email already exists';
  }
  if (message.includes('invalid login credentials') || message.includes('invalid email or password')) {
    return 'Incorrect email or password';
  }
  if (message.includes('rate limit') || message.includes('too many')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (message.includes('password')) {
    return error.message || 'That password could not be used';
  }
  return error?.message || 'Something went wrong. Please try again.';
}

function isMissingCloudObject(error) {
  const code = error?.code ?? '';
  const text = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();
  return (
    code === 'PGRST202' ||
    code === 'PGRST205' ||
    code === '42P01' ||
    text.includes('schema cache') ||
    text.includes('does not exist') ||
    text.includes('could not find the table') ||
    text.includes('could not find the function')
  );
}

export async function getSessionUser() {
  try {
    const client = getSupabaseClient();
    const { data, error } = await client.auth.getSession();
    if (error || !data.session?.user) return null;
    return toAuthUser(data.session.user);
  } catch {
    return null;
  }
}

export function onAuthChange(callback) {
  const client = getSupabaseClient();
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ? toAuthUser(session.user) : null, _event);
  });
  return () => data.subscription.unsubscribe();
}

export async function signUp(email, password, extras) {
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);
  const pwErr = validatePassword(password);
  if (pwErr) throw new Error(pwErr);

  const client = getSupabaseClient();
  const normalized = email.trim().toLowerCase();
  const fullName = extras?.fullName?.trim();
  const { data, error } = await client.auth.signUp({
    email: normalized,
    password,
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
      data: fullName ? { full_name: fullName, display_name: fullName } : undefined,
    },
  });
  if (error) throw new Error(friendlyAuthError(error));
  if (!data.user) throw new Error('Could not create account');
  const user = toAuthUser(data.user);
  return { ...user, needsEmailConfirmation: !data.session };
}

export async function signIn(email, password) {
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);
  if (!password) throw new Error('Password is required');

  const client = getSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw new Error(friendlyAuthError(error));
  if (!data.user) throw new Error('Could not log in');
  return toAuthUser(data.user);
}

export async function signOut() {
  const client = getSupabaseClient();
  await client.auth.signOut();
}

export async function requestPasswordReset(email) {
  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);
  const client = getSupabaseClient();
  const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: getAuthRedirectUrl(),
  });
  if (error) throw new Error(friendlyAuthError(error));
  return {
    ok: true,
    message: 'If an account exists for that email, we sent a reset link. Check your inbox and spam folder.',
  };
}

export async function updatePassword(password, confirm) {
  const pwErr = validatePassword(password, confirm);
  if (pwErr) throw new Error(pwErr);
  const client = getSupabaseClient();
  const { error } = await client.auth.updateUser({ password });
  if (error) throw new Error(friendlyAuthError(error));
}

/**
 * Two-step account deletion is enforced in the UI. This calls the same
 * delete_own_account RPC the mobile app uses, then signs out.
 */
export async function deleteAccount() {
  const client = getSupabaseClient();
  const { data, error: sessionError } = await client.auth.getSession();
  if (sessionError || !data.session?.user) {
    throw new Error('You need to be signed in to delete your account');
  }
  const { error } = await client.rpc('delete_own_account');
  if (error) {
    if (isMissingCloudObject(error)) {
      throw new Error(
        'Account deletion is not available yet. The delete-account database update still needs to be applied to the Mad Loot project. Your account was not deleted.',
      );
    }
    throw new Error(friendlyAuthError(error));
  }
  try {
    await client.auth.signOut();
  } catch {
    // The Auth user is already gone; ignore a failed sign-out.
  }
}

export function isRecoveryRedirect() {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const search = new URLSearchParams(window.location.search);
  return hash.get('type') === 'recovery' || search.get('type') === 'recovery';
}

/**
 * True when this visit is a sign-up confirmation (type=signup) or an
 * email-confirmed auth callback (code / tokens present without another auth type).
 */
export function isSignupConfirmationRedirect() {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const search = new URLSearchParams(window.location.search);
  const type = (hash.get('type') || search.get('type') || '').toLowerCase();
  if (type === 'signup' || type === 'email') return true;
  if (type === 'recovery' || type === 'magiclink' || type === 'invite' || type === 'email_change') {
    return false;
  }
  const hasCallback =
    search.has('code') ||
    search.has('token_hash') ||
    hash.has('access_token') ||
    hash.has('refresh_token') ||
    hash.has('token_hash');
  return hasCallback && !type;
}

export function clearAuthParamsFromUrl() {
  const url = new URL(window.location.href);
  ['code', 'type', 'error', 'error_description', 'error_code', 'token_hash'].forEach((key) => url.searchParams.delete(key));
  if (url.hash && /access_token|refresh_token|token_hash|type=|error=/.test(url.hash)) {
    url.hash = '';
  }
  window.history.replaceState({}, document.title, url.pathname + url.search);
}
