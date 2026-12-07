import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const plans = [
    {
      code: "FREE",
      name: "Starter (Gratis)",
      priceMonthly: 0,
      maxOutlets: 1,
      maxProducts: 50,
      maxUsers: 3,
      featuresJson: {
        pos: true,
        inventory: true,
        attendance: true,
        exportPdfExcel: true,
      },
    },
    {
      code: "GROWTH",
      name: "Growth",
      priceMonthly: 99000,
      maxOutlets: 3,
      maxProducts: 500,
      maxUsers: 15,
      featuresJson: {
        pos: true,
        inventory: true,
        attendance: true,
        exportPdfExcel: true,
        geofence: true,
      },
    },
    {
      code: "BUSINESS",
      name: "Business",
      priceMonthly: 249000,
      maxOutlets: 10,
      maxProducts: 0, // Unlimited
      maxUsers: 50,
      featuresJson: {
        pos: true,
        inventory: true,
        attendance: true,
        exportPdfExcel: true,
        geofence: true,
        prioritySupport: true,
      },
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      update: plan,
      create: plan,
    });
  }

  console.log("Seeded subscription plans successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
