"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Cleanup script — deletes all PrintJob orders, Payment records,
 * Complaints, order Notifications, Document records, and all stored PDFs
 * (both Cloudinary raw assets and local uploads).
 *
 * Run: npx ts-node src/scripts/clearOrders.ts
 */
require("../config/env"); // load .env before anything else
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = require("../config/env");
async function clearOrdersAndPdfs() {
    console.log('Connecting to MongoDB...');
    await mongoose_1.default.connect(env_1.env.MONGO_URI);
    console.log('Connected.');
    const { PrintJob } = await Promise.resolve().then(() => __importStar(require('../models/PrintJob')));
    const { Payment } = await Promise.resolve().then(() => __importStar(require('../models/Payment')));
    const { DocumentModel } = await Promise.resolve().then(() => __importStar(require('../models/Document')));
    const { Complaint } = await Promise.resolve().then(() => __importStar(require('../models/Complaint')));
    const { Notification } = await Promise.resolve().then(() => __importStar(require('../models/Notification')));
    const { StorageService } = await Promise.resolve().then(() => __importStar(require('../services/StorageService')));
    // 1. Delete all Document files from storage (Cloudinary + local)
    const docs = await DocumentModel.find({}).select('storageKey storageProvider').lean();
    let deletedStoredDocs = 0;
    for (const doc of docs) {
        if (doc.storageKey) {
            await StorageService.delete(doc.storageKey, doc.storageProvider || 'local');
            deletedStoredDocs++;
        }
    }
    // 2. Also purge any remaining raw PDFs under Cloudinary campusprint/documents
    let deletedCloudinaryExtras = 0;
    const hasCloudinary = Boolean(env_1.env.CLOUDINARY_CLOUD_NAME && env_1.env.CLOUDINARY_API_KEY && env_1.env.CLOUDINARY_API_SECRET);
    if (hasCloudinary) {
        const cloudinary = await Promise.resolve().then(() => __importStar(require('cloudinary')));
        cloudinary.v2.config({
            cloud_name: env_1.env.CLOUDINARY_CLOUD_NAME,
            api_key: env_1.env.CLOUDINARY_API_KEY,
            api_secret: env_1.env.CLOUDINARY_API_SECRET,
        });
        while (true) {
            const res = await cloudinary.v2.api.resources({
                resource_type: 'raw',
                type: 'upload',
                prefix: 'campusprint/documents',
                max_results: 100,
            });
            const publicIds = (res.resources || []).map((r) => r.public_id);
            if (publicIds.length === 0)
                break;
            await cloudinary.v2.api.delete_resources(publicIds, { resource_type: 'raw' });
            deletedCloudinaryExtras += publicIds.length;
        }
    }
    // 3. Delete all local PDF files in server/uploads
    const uploadsDir = path_1.default.resolve(process.cwd(), env_1.env.UPLOADS_DIR || 'uploads');
    let deletedLocalFiles = 0;
    if (fs_1.default.existsSync(uploadsDir)) {
        for (const entry of fs_1.default.readdirSync(uploadsDir)) {
            if (entry.toLowerCase().endsWith('.pdf')) {
                fs_1.default.unlinkSync(path_1.default.join(uploadsDir, entry));
                deletedLocalFiles++;
            }
        }
    }
    // 4. Delete MongoDB collections for orders, payments, complaints, notifications, and documents
    const [jobResult, paymentResult, docResult, complaintResult, notifResult] = await Promise.all([
        PrintJob.deleteMany({}),
        Payment.deleteMany({}),
        DocumentModel.deleteMany({}),
        Complaint.deleteMany({}),
        Notification.deleteMany({}),
    ]);
    console.log(`Deleted ${jobResult.deletedCount} PrintJob orders`);
    console.log(`Deleted ${paymentResult.deletedCount} Payment records`);
    console.log(`Deleted ${docResult.deletedCount} Document records`);
    console.log(`Deleted ${complaintResult.deletedCount} Complaint records`);
    console.log(`Deleted ${notifResult.deletedCount} Notification records`);
    console.log(`Removed ${deletedStoredDocs} tracked storage assets, ${deletedCloudinaryExtras} remaining Cloudinary raw assets, and ${deletedLocalFiles} local PDF files`);
    await mongoose_1.default.disconnect();
    process.exit(0);
}
clearOrdersAndPdfs().catch((err) => {
    console.error('Error clearing orders and PDFs:', err);
    process.exit(1);
});
//# sourceMappingURL=clearOrders.js.map