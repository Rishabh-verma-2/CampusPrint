/**
 * Cleanup script — deletes all PrintJob orders, Payment records,
 * Complaints, order Notifications, Document records, and all stored PDFs
 * (both Cloudinary raw assets and local uploads).
 *
 * Run: npx ts-node src/scripts/clearOrders.ts
 */
import '../config/env'; // load .env before anything else
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../config/env';

async function clearOrdersAndPdfs(): Promise<void> {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(env.MONGO_URI);
  console.log('Connected.');

  const { PrintJob } = await import('../models/PrintJob');
  const { Payment } = await import('../models/Payment');
  const { DocumentModel } = await import('../models/Document');
  const { Complaint } = await import('../models/Complaint');
  const { Notification } = await import('../models/Notification');
  const { StorageService } = await import('../services/StorageService');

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
  const hasCloudinary =
    Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
  if (hasCloudinary) {
    const cloudinary = await import('cloudinary');
    cloudinary.v2.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
    });

    while (true) {
      const res = await cloudinary.v2.api.resources({
        resource_type: 'raw',
        type: 'upload',
        prefix: 'campusprint/documents',
        max_results: 100,
      });
      const publicIds: string[] = (res.resources || []).map((r: { public_id: string }) => r.public_id);
      if (publicIds.length === 0) break;
      await cloudinary.v2.api.delete_resources(publicIds, { resource_type: 'raw' });
      deletedCloudinaryExtras += publicIds.length;
    }
  }

  // 3. Delete all local PDF files in server/uploads
  const uploadsDir = path.resolve(process.cwd(), env.UPLOADS_DIR || 'uploads');
  let deletedLocalFiles = 0;
  if (fs.existsSync(uploadsDir)) {
    for (const entry of fs.readdirSync(uploadsDir)) {
      if (entry.toLowerCase().endsWith('.pdf')) {
        fs.unlinkSync(path.join(uploadsDir, entry));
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

  await mongoose.disconnect();
  process.exit(0);
}

clearOrdersAndPdfs().catch((err) => {
  console.error('Error clearing orders and PDFs:', err);
  process.exit(1);
});
