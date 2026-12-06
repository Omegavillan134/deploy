import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { passwordChangeSchema } from "../src/lib/settings";
import { hashPassword } from "../src/lib/password";

const db = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !z.email().safeParse(email).success) {
    throw new Error("Set ADMIN_EMAIL to the intended administrator's email address.");
  }
  if (!password || !passwordChangeSchema.shape.newPassword.safeParse(password).success) {
    throw new Error("Set ADMIN_PASSWORD to 10–72 characters including uppercase, lowercase, and a number.");
  }
  const passwordHash = hashPassword(password);
  const user = await db.user.upsert({
    where: { email },
    update: {
      passwordHash,
      role: "ADMIN",
      approved: true,
      sessions: { deleteMany: {} },
      devices: { updateMany: { where: { trusted: true }, data: { trusted: false } } },
      otpCodes: { deleteMany: {} },
    },
    create: {
      email,
      passwordHash,
      firstName: "System",
      lastName: "Administrator",
      role: "ADMIN",
      approved: true,
    },
  });
  console.log(`Admin ready: ${user.email}`);
}

main().finally(() => db.$disconnect());