import { IPrintJob } from '../models/PrintJob';
/**
 * Deletes stored PDF files (Cloudinary / local disk) and removes Document records
 * for a completed/closed PrintJob while preserving filename snapshots on the order.
 */
export declare function purgeJobDocuments(job: IPrintJob): Promise<number>;
//# sourceMappingURL=documentCleanup.d.ts.map