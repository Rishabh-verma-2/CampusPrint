import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/authenticate';
import {
  getAdminDashboard,
  getUniversities,
  getUniversityById,
  createUniversity,
  getCampuses,
  createCampus,
  getAdminVendors,
  createVendor,
  updateVendorStatus,
  approveVendor,
  suspendVendor,
  getVendorCredentials,
  getUsers,
  getStudentDetails,
  deactivateUser,
  getAdminOrders,
  getAdminOrderById,
  getAdminOrderPdf,
  deleteCompletedOrderPdfs,
  getAdminPayments,
  getComplaints,
  updateComplaint,
  getAdminAnalytics,
  getAuditLogs,
  getAdminSettings,
  updateAdminSettings,
} from '../controllers/adminController';

const router = Router();

// All admin routes require admin role
router.use(authenticate, requireAdmin);

// Dashboard
router.get('/dashboard', getAdminDashboard);

// Universities & Campuses
router.get('/universities', getUniversities);
router.get('/universities/:id', getUniversityById);
router.post('/universities', createUniversity);
router.get('/campuses', getCampuses);
router.post('/campuses', createCampus);

// Vendors
router.get('/vendors', getAdminVendors);
router.post('/vendors', createVendor);
router.patch('/vendors/:id/status', updateVendorStatus);
router.post('/vendors/:id/approve', approveVendor);
router.post('/vendors/:id/suspend', suspendVendor);
router.get('/vendors/:id/credentials', getVendorCredentials);

// Students / Users
router.get('/students', getUsers);
router.get('/students/:id', getStudentDetails);
router.get('/users', getUsers);
router.patch('/users/:id/deactivate', deactivateUser);

// Orders
router.get('/orders', getAdminOrders);
router.delete('/orders/completed-pdfs', deleteCompletedOrderPdfs);
router.get('/orders/:id', getAdminOrderById);
router.get('/orders/:id/pdf', getAdminOrderPdf);
router.delete('/orders/:id/pdfs', deleteCompletedOrderPdfs);

// Payments
router.get('/payments', getAdminPayments);

// Complaints
router.get('/complaints', getComplaints);
router.patch('/complaints/:id', updateComplaint);

// Analytics
router.get('/analytics', getAdminAnalytics);

// Audit Logs
router.get('/audit-logs', getAuditLogs);

// Settings
router.get('/settings', getAdminSettings);
router.patch('/settings', updateAdminSettings);

export default router;
