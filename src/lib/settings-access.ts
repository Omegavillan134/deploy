import { getSessionUser } from "@/lib/auth/session";


export async function settingsAccess() {
  
  const user = await getSessionUser();
  return user ?? Response.json({ error: "Not found." }, { status: 404 });
}
