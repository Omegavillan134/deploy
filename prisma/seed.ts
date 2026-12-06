import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  if ((await db.holiday.count()) === 0) {
    await db.holiday.createMany({
      data: [
        { name: "National Heroes Day", date: new Date("2026-08-31T00:00:00.000Z"), recurring: true },
        { name: "Christmas Day", date: new Date("2026-12-25T00:00:00.000Z"), recurring: true },
      ],
    });
  }

  console.log("Holiday seed complete.");
}

main().finally(() => db.$disconnect());
