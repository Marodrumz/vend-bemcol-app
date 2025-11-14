"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcrypt_1 = __importDefault(require("bcrypt"));
const prisma = new client_1.PrismaClient();
async function main() {
    const passwordHash = await bcrypt_1.default.hash('Admin123!', 10);
    const admin = await prisma.user.upsert({
        where: { email: 'admin@example.com' },
        update: {},
        create: {
            email: 'admin@example.com',
            passwordHash,
            role: 'admin',
        },
    });
    // Example meters for brand detection
    const meters = [
        { meterNo: '110000000001', brandCode: 'hexing' },
        { meterNo: '220000000002', brandCode: 'stron' },
        { meterNo: '330000000003', brandCode: 'conlog' },
        { meterNo: '440000000004', brandCode: 'mojec' },
        { meterNo: '550000000005', brandCode: 'momas' },
    ];
    for (const m of meters) {
        await prisma.meter.upsert({
            where: { meterNo: m.meterNo },
            update: {},
            create: m,
        });
    }
    console.log({ admin, meters });
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
