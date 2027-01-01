"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(8).max(128),
});

export type AuthResult = { error?: string; message?: string };

export async function signInAction(_previous: AuthResult, formData: FormData): Promise<AuthResult> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Enter a valid email and a password of at least 8 characters." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Account access is not configured yet. Add the Supabase environment variables to continue." };

  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "We couldn't sign you in. Check your email and password, then try again." };
  redirect("/account");
}

export async function signUpAction(_previous: AuthResult, formData: FormData): Promise<AuthResult> {
  const parsed = credentialsSchema.extend({
    displayName: z.string().trim().min(1).max(100),
  }).safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    displayName: formData.get("displayName"),
  });
  if (!parsed.success) return { error: "Enter your name, a valid email, and a password of at least 8 characters." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Account creation is not configured yet. Add the Supabase environment variables to continue." };

  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { display_name: parsed.data.displayName } },
  });
  if (error) return { error: "We couldn't create the account. Please check the details and try again." };
  return { message: "Check your email for a verification link before signing in." };
}

export async function requestPasswordResetAction(_previous: AuthResult, formData: FormData): Promise<AuthResult> {
  const email = z.string().trim().email().max(320).safeParse(formData.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  const supabase = await createSupabaseServerClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!supabase || !siteUrl) return { error: "Password recovery is not configured. Contact the site operator." };
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: new URL("/auth/callback?next=/reset-password", siteUrl).toString(),
  });
  if (error) return { error: "We couldn't send a reset link. Check the email configuration and try again." };
  return { message: "If an account exists for that address, a password reset link has been sent." };
}

export async function updatePasswordAction(_previous: AuthResult, formData: FormData): Promise<AuthResult> {
  const parsed = z.object({
    password: z.string().min(8).max(128),
    confirmation: z.string().min(8).max(128),
  }).safeParse({
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
  if (!parsed.success || parsed.data.password !== parsed.data.confirmation) {
    return { error: "Enter matching passwords of at least 8 characters." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Password recovery is not configured." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "The reset link is invalid or expired. Request a new link." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "The password could not be updated. Request a new reset link and try again." };
  redirect("/account");
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/");
}

export async function setReadingListItem(bookId: string, saved: boolean) {
  const parsedId = z.string().uuid().safeParse(bookId);
  if (!parsedId.success) return { error: "This book record is invalid." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Account storage is not configured." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to save books to your account." };
  const result = saved
    ? await supabase.from("reading_list_items").upsert({ user_id: user.id, book_id: parsedId.data })
    : await supabase.from("reading_list_items").delete().eq("user_id", user.id).eq("book_id", parsedId.data);
  if (result.error) return { error: "Your reading list could not be updated." };
  return { saved };
}

export async function setBookBookmark(bookId: string, bookmarked: boolean) {
  const parsedId = z.string().uuid().safeParse(bookId);
  if (!parsedId.success) return { error: "This book record is invalid." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Account storage is not configured." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to save bookmarks to your account." };
  const result = bookmarked
    ? await supabase.from("bookmarks").upsert({ user_id: user.id, book_id: parsedId.data, position: {} }, { onConflict: "user_id,book_id" })
    : await supabase.from("bookmarks").delete().eq("user_id", user.id).eq("book_id", parsedId.data);
  if (result.error) return { error: "Your bookmark could not be updated." };
  return { bookmarked };
}
