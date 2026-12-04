"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.purgeJobDocuments = purgeJobDocuments;
const Document_1 = require("../models/Document");
const PrintJob_1 = require("../models/PrintJob");
const StorageService_1 = require("../services/StorageService");
function extractId(ref) {
    if (!ref)
        return null;
    if (typeof ref === 'object' && ref !== null && '_id' in ref) {
        return String(ref._id);
    }
    return String(ref);
}
/**
 * Deletes stored PDF files (Cloudinary / local disk) and removes Document records
 * for a completed/closed PrintJob while preserving filename snapshots on the order.
 */
async function purgeJobDocuments(job) {
    const allDocIds = [];
    const primaryDocIds = [];
    if (Array.isArray(job.documentIds) && job.documentIds.length > 0) {
        for (const ref of job.documentIds) {
            const id = extractId(ref);
            if (id && !primaryDocIds.includes(id))
                primaryDocIds.push(id);
            if (id && !allDocIds.includes(id))
                allDocIds.push(id);
        }
    }
    const mainId = extractId(job.documentId);
    if (mainId) {
        if (!primaryDocIds.includes(mainId))
            primaryDocIds.push(mainId);
        if (!allDocIds.includes(mainId))
            allDocIds.push(mainId);
    }
    const origId = extractId(job.originalDocumentId);
    if (origId && !allDocIds.includes(origId)) {
        allDocIds.push(origId);
    }
    if (allDocIds.length === 0)
        return 0;
    const existingDocs = await Document_1.DocumentModel.find({ _id: { $in: allDocIds } });
    if (existingDocs.length === 0)
        return 0;
    // Preserve filenames on PrintJob before deleting Document records from MongoDB
    const snapshotSource = existingDocs.filter((d) => primaryDocIds.includes(d._id.toString()));
    const docsToSnapshot = snapshotSource.length > 0 ? snapshotSource : existingDocs;
    const existingNames = new Set((job.documentSnapshots || []).map((s) => s.originalName));
    const newSnapshots = docsToSnapshot
        .filter((d) => !existingNames.has(d.originalName))
        .map((d) => ({
        originalName: d.originalName,
        fileSize: d.fileSize,
        pageCount: d.pageCount,
    }));
    if (newSnapshots.length > 0) {
        job.documentSnapshots = [...(job.documentSnapshots || []), ...newSnapshots];
        await job.save();
    }
    let deletedCount = 0;
    for (const doc of existingDocs) {
        try {
            const otherActiveJob = await PrintJob_1.PrintJob.findOne({
                _id: { $ne: job._id },
                status: { $nin: ['COLLECTED', 'CANCELLED', 'FAILED'] },
                $or: [
                    { documentId: doc._id },
                    { documentIds: doc._id },
                    { originalDocumentId: doc._id },
                ],
            }).select('_id').lean();
            if (!otherActiveJob) {
                await StorageService_1.StorageService.delete(doc.storageKey, doc.storageProvider);
                await Document_1.DocumentModel.findByIdAndDelete(doc._id);
                deletedCount += 1;
            }
        }
        catch (err) {
            console.warn(`[Cleanup] Error deleting document ${doc._id}:`, err?.message);
        }
    }
    return deletedCount;
}
//# sourceMappingURL=documentCleanup.js.map