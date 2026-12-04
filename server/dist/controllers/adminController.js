"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateAdminSettings = exports.getAdminSettings = exports.getAuditLogs = exports.getAdminAnalytics = exports.updateComplaint = exports.getComplaints = exports.getAdminPayments = exports.deleteCompletedOrderPdfs = exports.getAdminOrderPdf = exports.getAdminOrderById = exports.getAdminOrders = exports.deactivateUser = exports.getStudentDetails = exports.getUsers = exports.createVendor = exports.getVendorCredentials = exports.suspendVendor = exports.approveVendor = exports.updateVendorStatus = exports.getAdminVendors = exports.createCampus = exports.getCampuses = exports.createUniversity = exports.getUniversityById = exports.getUniversities = exports.getAdminDashboard = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const errorHandler_1 = require("../middleware/errorHandler");
const User_1 = require("../models/User");
const Vendor_1 = require("../models/Vendor");
const PrintJob_1 = require("../models/PrintJob");
const Document_1 = require("../models/Document");
const Payment_1 = require("../models/Payment");
const University_1 = require("../models/University");
const Campus_1 = require("../models/Campus");
const AuditLog_1 = require("../models/AuditLog");
const Complaint_1 = require("../models/Complaint");
const Settings_1 = require("../models/Settings");
const StudentProfile_1 = require("../models/StudentProfile");
const StorageService_1 = require("../services/StorageService");
const documentCleanup_1 = require("../utils/documentCleanup");
const logAction = async (actorId, action, entityType, entityId, metadata) => {
    try {
        await AuditLog_1.AuditLog.create({ actorId, action, entityType, entityId, metadata });
    }
    catch (err) {
        // Non-blocking
    }
};
// ─── 1. Admin Dashboard ───────────────────────────────────────────────────────
exports.getAdminDashboard = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    // 1. Parul University context
    const university = await University_1.University.findOne({ code: 'PU' }) || await University_1.University.findOne();
    // 2. 8 Real-time KPI Stats
    const [totalStudents, activeVendors, todayJobs, pendingJobs, completedJobs, cancelledJobs,] = await Promise.all([
        User_1.User.countDocuments({ role: 'STUDENT', isActive: true }),
        Vendor_1.Vendor.countDocuments({ status: 'ACTIVE' }),
        PrintJob_1.PrintJob.countDocuments({ createdAt: { $gte: today } }),
        PrintJob_1.PrintJob.countDocuments({ status: { $in: ['QUEUED', 'ACCEPTED', 'PRINTING'] } }),
        PrintJob_1.PrintJob.countDocuments({ status: 'COLLECTED', createdAt: { $gte: today } }),
        PrintJob_1.PrintJob.countDocuments({ status: 'CANCELLED', createdAt: { $gte: today } }),
    ]);
    const paidStatuses = ['PAID', 'QUEUED', 'ACCEPTED', 'PRINTING', 'READY', 'COLLECTED'];
    // Real-time Revenue calculation (all paid/fulfilled jobs)
    const revenueAgg = await PrintJob_1.PrintJob.aggregate([
        { $match: { status: { $in: paidStatuses }, createdAt: { $gte: today } } },
        { $group: { _id: null, total: { $sum: '$pricing.total' }, platform: { $sum: '$pricing.platformFee' } } },
    ]);
    const todayRevenue = revenueAgg[0]?.total || 0;
    const todayPlatformFee = revenueAgg[0]?.platform || 0;
    // 3. Last 7 Days Orders & Revenue Trends
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const rawDaily = await PrintJob_1.PrintJob.aggregate([
        { $match: { createdAt: { $gte: sevenDaysAgo } } },
        {
            $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                orders: { $sum: 1 },
                revenue: {
                    $sum: {
                        $cond: [{ $in: ['$status', paidStatuses] }, '$pricing.total', 0],
                    },
                },
            },
        },
    ]);
    const dailyMap = new Map(rawDaily.map((d) => [d._id, d]));
    const orders7Days = [];
    const revenue7Days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateKey = d.toISOString().split('T')[0];
        const label = d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
        const matched = dailyMap.get(dateKey);
        orders7Days.push({
            date: dateKey,
            label,
            orders: matched?.orders || 0,
        });
        revenue7Days.push({
            date: dateKey,
            label,
            revenue: matched?.revenue || 0,
        });
    }
    // 4. Status Distribution Breakdown
    const rawStatus = await PrintJob_1.PrintJob.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const statusMap = new Map(rawStatus.map((s) => [s._id, s.count]));
    const statusDistribution = [
        { status: 'QUEUED', label: 'Queued', count: statusMap.get('QUEUED') || 0, color: '#f59e0b' },
        { status: 'ACCEPTED', label: 'Accepted', count: statusMap.get('ACCEPTED') || 0, color: '#3b82f6' },
        { status: 'PRINTING', label: 'Printing', count: statusMap.get('PRINTING') || 0, color: '#8b5cf6' },
        { status: 'READY', label: 'Ready', count: statusMap.get('READY') || 0, color: '#06b6d4' },
        { status: 'COLLECTED', label: 'Completed', count: statusMap.get('COLLECTED') || 0, color: '#10b981' },
        { status: 'CANCELLED', label: 'Cancelled', count: statusMap.get('CANCELLED') || 0, color: '#ef4444' },
    ];
    // 5. Recent Orders
    const recentOrders = await PrintJob_1.PrintJob.find()
        .populate('studentId', 'name email phone enrollmentNumber')
        .populate('vendorId', 'shopName address')
        .populate('documentId', 'originalName fileSize pageCount')
        .populate('documentIds', 'originalName fileSize pageCount')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean();
    res.json({
        success: true,
        data: {
            university: {
                _id: university?._id,
                name: university?.name || 'Parul University',
                code: university?.code || 'PU',
                location: university?.location || 'Vadodara, Gujarat',
            },
            stats: {
                totalStudents,
                activeVendors,
                todayJobs,
                todayRevenue,
                pendingJobs,
                completedJobs,
                cancelledJobs,
                todayPlatformFee,
            },
            orders7Days,
            revenue7Days,
            statusDistribution,
            recentOrders,
        },
    });
});
// ─── 2. Universities ──────────────────────────────────────────────────────────
exports.getUniversities = (0, errorHandler_1.asyncHandler)(async (_req, res) => {
    const universities = await University_1.University.find().lean();
    // Attach real metrics and campuses for each university
    const enriched = await Promise.all(universities.map(async (uni) => {
        const [studentCount, vendorCount, orderCount, campuses] = await Promise.all([
            User_1.User.countDocuments({ role: 'STUDENT', universityId: uni._id }),
            Vendor_1.Vendor.countDocuments({ universityId: uni._id }),
            PrintJob_1.PrintJob.countDocuments({ universityId: uni._id }),
            Campus_1.Campus.find({ universityId: uni._id }).lean(),
        ]);
        return {
            ...uni,
            studentCount,
            vendorCount,
            orderCount,
            campuses,
        };
    }));
    res.json({ success: true, data: { universities: enriched } });
});
exports.getUniversityById = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const university = await University_1.University.findById(req.params.id).lean();
    if (!university)
        throw (0, errorHandler_1.createError)('University not found', 404, 'UNIVERSITY_NOT_FOUND');
    const campuses = await Campus_1.Campus.find({ universityId: university._id }).lean();
    const [studentCount, vendorCount, orderCount] = await Promise.all([
        User_1.User.countDocuments({ role: 'STUDENT', universityId: university._id }),
        Vendor_1.Vendor.countDocuments({ universityId: university._id }),
        PrintJob_1.PrintJob.countDocuments({ universityId: university._id }),
    ]);
    res.json({
        success: true,
        data: {
            university: {
                ...university,
                campuses,
                studentCount,
                vendorCount,
                orderCount,
            },
        },
    });
});
exports.createUniversity = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const university = await University_1.University.create(req.body);
    await logAction(req.user._id, 'CREATE_UNIVERSITY', 'University', university._id.toString(), req.body);
    res.status(201).json({ success: true, data: { university } });
});
exports.getCampuses = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { universityId } = req.query;
    const filter = {};
    if (universityId)
        filter.universityId = universityId;
    const campuses = await Campus_1.Campus.find(filter).populate('universityId', 'name').lean();
    res.json({ success: true, data: { campuses } });
});
exports.createCampus = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const campus = await Campus_1.Campus.create(req.body);
    await logAction(req.user._id, 'CREATE_CAMPUS', 'Campus', campus._id.toString(), req.body);
    res.status(201).json({ success: true, data: { campus } });
});
// ─── 3. Vendors Management ────────────────────────────────────────────────────
exports.getAdminVendors = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { status, search, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status && status !== 'ALL')
        filter.status = status;
    if (search) {
        filter.$or = [
            { shopName: { $regex: search, $options: 'i' } },
            { ownerName: { $regex: search, $options: 'i' } },
            { phone: { $regex: search, $options: 'i' } },
        ];
    }
    const [vendors, total] = await Promise.all([
        Vendor_1.Vendor.find(filter)
            .populate('userId', 'name email phone')
            .populate('campusId', 'name')
            .populate('universityId', 'name')
            .sort({ createdAt: -1 })
            .skip((Number(page) - 1) * Number(limit))
            .limit(Number(limit))
            .lean(),
        Vendor_1.Vendor.countDocuments(filter),
    ]);
    // Enrich with live orders and revenue counts
    const enriched = await Promise.all(vendors.map(async (v) => {
        const [orderCount, revenueAgg] = await Promise.all([
            PrintJob_1.PrintJob.countDocuments({ vendorId: v._id }),
            PrintJob_1.PrintJob.aggregate([
                { $match: { vendorId: v._id, status: 'COLLECTED' } },
                { $group: { _id: null, total: { $sum: '$pricing.vendorAmount' } } },
            ]),
        ]);
        return {
            ...v,
            ordersCount: orderCount,
            revenue: revenueAgg[0]?.total || 0,
        };
    }));
    res.json({ success: true, data: { vendors: enriched, total } });
});
exports.updateVendorStatus = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { status } = req.body;
    const vendorId = req.params.id;
    if (!['ACTIVE', 'SUSPENDED', 'PENDING'].includes(status)) {
        throw (0, errorHandler_1.createError)('Invalid vendor status', 400, 'INVALID_STATUS');
    }
    const updateFields = { status };
    if (status === 'SUSPENDED') {
        updateFields.availability = 'CLOSED';
    }
    const vendor = await Vendor_1.Vendor.findByIdAndUpdate(vendorId, updateFields, { new: true });
    if (!vendor)
        throw (0, errorHandler_1.createError)('Vendor not found', 404, 'VENDOR_NOT_FOUND');
    await logAction(req.user._id, status === 'ACTIVE' ? 'ADMIN_ACTIVATED_VENDOR' : 'ADMIN_DEACTIVATED_VENDOR', 'Vendor', vendor._id.toString(), { shopName: vendor.shopName, previousStatus: vendor.status, newStatus: status });
    res.json({ success: true, data: { vendor } });
});
exports.approveVendor = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const vendor = await Vendor_1.Vendor.findByIdAndUpdate(req.params.id, { status: 'ACTIVE' }, { new: true });
    if (!vendor)
        throw (0, errorHandler_1.createError)('Vendor not found', 404, 'VENDOR_NOT_FOUND');
    await logAction(req.user._id, 'ADMIN_ACTIVATED_VENDOR', 'Vendor', req.params.id, { shopName: vendor.shopName });
    res.json({ success: true, data: { vendor } });
});
exports.suspendVendor = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const vendor = await Vendor_1.Vendor.findByIdAndUpdate(req.params.id, { status: 'SUSPENDED', availability: 'CLOSED' }, { new: true });
    if (!vendor)
        throw (0, errorHandler_1.createError)('Vendor not found', 404, 'VENDOR_NOT_FOUND');
    await logAction(req.user._id, 'ADMIN_DEACTIVATED_VENDOR', 'Vendor', req.params.id, { shopName: vendor.shopName, reason: req.body.reason });
    res.json({ success: true, data: { vendor } });
});
exports.getVendorCredentials = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { id } = req.params;
    const vendor = await Vendor_1.Vendor.findById(id).populate('userId', 'email phone name');
    if (!vendor)
        throw (0, errorHandler_1.createError)('Vendor not found', 404, 'VENDOR_NOT_FOUND');
    const user = vendor.userId;
    res.json({
        success: true,
        data: {
            credentials: {
                email: user?.email || '',
                phone: vendor.phone || user?.phone || '',
                password: vendor.portalPassword || 'Print@1931',
                shopName: vendor.shopName,
                ownerName: vendor.ownerName,
            },
        },
        message: 'Vendor credentials retrieved successfully',
    });
});
exports.createVendor = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { shopName, ownerName, phone, email, password, address, bwPerPage = 1.5, colorPerPage = 5.0, duplexDiscount = 0, openTime = '08:30', closeTime = '20:00', } = req.body;
    if (!shopName || !ownerName || !phone || !address) {
        throw (0, errorHandler_1.createError)('Shop name, owner name, phone number, and campus location are required', 400, 'FIELDS_REQUIRED');
    }
    // Get Parul University & Campus
    const [university, campus] = await Promise.all([
        University_1.University.findOne({ code: 'PU' }) || (await University_1.University.findOne()),
        Campus_1.Campus.findOne({ name: { $regex: 'Main Campus', $options: 'i' } }) || (await Campus_1.Campus.findOne()),
    ]);
    if (!university || !campus) {
        throw (0, errorHandler_1.createError)('University or campus configuration missing', 500, 'CONFIG_ERROR');
    }
    const vendorPhone = phone.trim();
    const cleanShopSlug = shopName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 10) || 'shop';
    const phoneSuffix = vendorPhone.slice(-4);
    const vendorEmail = email && email.trim()
        ? email.trim().toLowerCase()
        : `vendor.${cleanShopSlug}.${phoneSuffix}@campusprint.in`;
    // Auto-generate memorable password if not provided
    const randomPin = Math.floor(1000 + Math.random() * 9000);
    const rawPassword = password && password.trim() ? password.trim() : `Print@${randomPin}`;
    const saltRounds = 10;
    const passwordHash = await bcryptjs_1.default.hash(rawPassword, saltRounds);
    // Check if user already exists
    let vendorUser = await User_1.User.findOne({ $or: [{ email: vendorEmail }, { phone: vendorPhone }] });
    if (!vendorUser) {
        vendorUser = await User_1.User.create({
            name: ownerName.trim(),
            email: vendorEmail,
            phone: vendorPhone,
            passwordHash,
            role: 'VENDOR',
            universityId: university._id,
            campusId: campus._id,
            isActive: true,
        });
    }
    else {
        // If existing user, update their role to VENDOR, assign the password & ensure active
        vendorUser.name = ownerName.trim();
        vendorUser.passwordHash = passwordHash;
        vendorUser.role = 'VENDOR';
        vendorUser.isActive = true;
        vendorUser.universityId = university._id;
        vendorUser.campusId = campus._id;
        await vendorUser.save();
    }
    // Check if vendor already exists for this user
    const existingVendor = await Vendor_1.Vendor.findOne({ userId: vendorUser._id });
    if (existingVendor) {
        throw (0, errorHandler_1.createError)('A vendor store is already registered for this user/phone', 400, 'VENDOR_EXISTS');
    }
    const vendor = await Vendor_1.Vendor.create({
        userId: vendorUser._id,
        shopName: shopName.trim(),
        ownerName: ownerName.trim(),
        phone: vendorPhone,
        address: address.trim(),
        universityId: university._id,
        campusId: campus._id,
        status: 'ACTIVE',
        availability: 'OPEN',
        portalPassword: rawPassword,
        pricing: {
            bwPerPage: Number(bwPerPage) || 1.5,
            colorPerPage: Number(colorPerPage) || 5.0,
            duplexDiscount: Number(duplexDiscount) || 0,
        },
        operatingHours: {
            open: openTime || '08:30',
            close: closeTime || '20:00',
            days: [1, 2, 3, 4, 5, 6],
        },
        isActive: true,
    });
    await logAction(req.user._id, 'ADMIN_CREATED_VENDOR', 'Vendor', vendor._id.toString(), {
        shopName: vendor.shopName,
        ownerName: vendor.ownerName,
        status: vendor.status,
        availability: vendor.availability,
    });
    res.status(201).json({
        success: true,
        data: {
            vendor,
            credentials: {
                email: vendorEmail,
                phone: vendorPhone,
                password: rawPassword,
                loginUrl: '/vendor/login',
            },
        },
        message: 'Vendor store generated and credentials created successfully',
    });
});
// ─── 4. Students Management ───────────────────────────────────────────────────
exports.getUsers = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { search, page = 1, limit = 20 } = req.query;
    const filter = { role: 'STUDENT' };
    if (search) {
        filter.$or = [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
            { phone: { $regex: search, $options: 'i' } },
            { enrollmentNumber: { $regex: search, $options: 'i' } },
        ];
    }
    const [users, total] = await Promise.all([
        User_1.User.find(filter)
            .select('-passwordHash -refreshToken')
            .populate('universityId', 'name')
            .populate('campusId', 'name')
            .sort({ createdAt: -1 })
            .skip((Number(page) - 1) * Number(limit))
            .limit(Number(limit))
            .lean(),
        User_1.User.countDocuments(filter),
    ]);
    // Enrich with student profile, order counts and last activity
    const enriched = await Promise.all(users.map(async (u) => {
        const [profile, orderCount, lastJob] = await Promise.all([
            StudentProfile_1.StudentProfile.findOne({ userId: u._id }).lean(),
            PrintJob_1.PrintJob.countDocuments({ studentId: u._id }),
            PrintJob_1.PrintJob.findOne({ studentId: u._id }).sort({ createdAt: -1 }).select('createdAt').lean(),
        ]);
        return {
            ...u,
            enrollmentNumber: u.enrollmentNumber || profile?.studentId || '',
            department: profile?.department || 'General',
            orderCount,
            lastActivity: lastJob?.createdAt || u.createdAt,
        };
    }));
    res.json({ success: true, data: { students: enriched, total } });
});
exports.getStudentDetails = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const student = await User_1.User.findOne({ _id: req.params.id, role: 'STUDENT' })
        .select('-passwordHash -refreshToken')
        .populate('universityId', 'name')
        .populate('campusId', 'name')
        .lean();
    if (!student)
        throw (0, errorHandler_1.createError)('Student not found', 404, 'STUDENT_NOT_FOUND');
    const [profile, jobs, totalOrders] = await Promise.all([
        StudentProfile_1.StudentProfile.findOne({ userId: student._id }).lean(),
        PrintJob_1.PrintJob.find({ studentId: student._id })
            .populate('vendorId', 'shopName')
            .populate('documentId', 'originalName')
            .sort({ createdAt: -1 })
            .limit(10)
            .lean(),
        PrintJob_1.PrintJob.countDocuments({ studentId: student._id }),
    ]);
    res.json({
        success: true,
        data: {
            student: {
                ...student,
                enrollmentNumber: student.enrollmentNumber || profile?.studentId || '',
                department: profile?.department,
                year: profile?.year,
                totalOrders,
                jobs,
            },
        },
    });
});
exports.deactivateUser = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const user = await User_1.User.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!user)
        throw (0, errorHandler_1.createError)('User not found', 404, 'USER_NOT_FOUND');
    await logAction(req.user._id, 'DEACTIVATE_USER', 'User', req.params.id, { userName: user.name });
    res.json({ success: true, message: 'User deactivated' });
});
// ─── 5. Orders / Print Jobs ───────────────────────────────────────────────────
exports.getAdminOrders = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { status, search, vendorId, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status && status !== 'ALL')
        filter.status = status;
    if (vendorId)
        filter.vendorId = vendorId;
    if (search) {
        filter.$or = [
            { publicToken: { $regex: search, $options: 'i' } },
            { customerName: { $regex: search, $options: 'i' } },
            { customerPhone: { $regex: search, $options: 'i' } },
            { customerEnrollment: { $regex: search, $options: 'i' } },
        ];
    }
    const existingDocIds = await Document_1.DocumentModel.distinct('_id');
    const [jobs, total, pendingCompletedPdfsCount] = await Promise.all([
        PrintJob_1.PrintJob.find(filter)
            .populate('studentId', 'name email phone enrollmentNumber')
            .populate('vendorId', 'shopName address phone')
            .populate('documentId', 'originalName fileSize pageCount isDeleted')
            .populate('documentIds', 'originalName fileSize pageCount isDeleted')
            .sort({ createdAt: -1 })
            .skip((Number(page) - 1) * Number(limit))
            .limit(Number(limit))
            .lean(),
        PrintJob_1.PrintJob.countDocuments(filter),
        existingDocIds.length > 0
            ? PrintJob_1.PrintJob.countDocuments({
                status: 'COLLECTED',
                $or: [
                    { documentId: { $in: existingDocIds } },
                    { documentIds: { $in: existingDocIds } },
                    { originalDocumentId: { $in: existingDocIds } },
                ],
            })
            : Promise.resolve(0),
    ]);
    res.json({ success: true, data: { jobs, total, pendingCompletedPdfsCount } });
});
exports.getAdminOrderById = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const job = await PrintJob_1.PrintJob.findById(req.params.id)
        .populate('studentId', 'name email phone enrollmentNumber')
        .populate('vendorId', 'shopName address phone')
        .populate('documentId', 'originalName fileSize pageCount fileType isDeleted')
        .populate('documentIds', 'originalName fileSize pageCount fileType isDeleted')
        .lean();
    if (!job)
        throw (0, errorHandler_1.createError)('Order not found', 404, 'ORDER_NOT_FOUND');
    res.json({ success: true, data: { job } });
});
exports.getAdminOrderPdf = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const job = await PrintJob_1.PrintJob.findById(req.params.id);
    if (!job)
        throw (0, errorHandler_1.createError)('Order not found', 404, 'ORDER_NOT_FOUND');
    const requestedDocId = typeof req.query.docId === 'string' ? req.query.docId : undefined;
    const allowedIds = new Set([
        job.documentId?.toString(),
        job.originalDocumentId?.toString(),
        ...(job.documentIds || []).map((d) => d.toString()),
    ].filter(Boolean));
    const targetDocId = requestedDocId || job.documentId?.toString();
    if (!targetDocId || !allowedIds.has(targetDocId)) {
        throw (0, errorHandler_1.createError)('Requested document does not belong to this order', 400, 'INVALID_DOCUMENT');
    }
    const doc = await Document_1.DocumentModel.findById(targetDocId);
    if (!doc || doc.isDeleted) {
        throw (0, errorHandler_1.createError)('PDF has been deleted from storage', 404, 'DOCUMENT_DELETED');
    }
    const encodedName = encodeURIComponent(doc.originalName || 'document.pdf');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${encodedName}"`);
    if (doc.storageProvider === 'local') {
        const filePath = path_1.default.resolve(process.cwd(), doc.storageKey);
        if (!fs_1.default.existsSync(filePath)) {
            throw (0, errorHandler_1.createError)('PDF file not found on disk', 404, 'FILE_NOT_FOUND');
        }
        fs_1.default.createReadStream(filePath).pipe(res);
        return;
    }
    const signedUrl = await StorageService_1.StorageService.getSignedUrl(doc.storageKey, doc.storageProvider);
    const upstream = await fetch(signedUrl);
    if (!upstream.ok) {
        throw (0, errorHandler_1.createError)('Unable to fetch PDF from cloud storage', 502, 'STORAGE_FETCH_FAILED');
    }
    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.send(buffer);
});
exports.deleteCompletedOrderPdfs = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const id = typeof req.params.id === 'string' ? req.params.id : undefined;
    const filter = id ? { _id: id } : { status: 'COLLECTED' };
    const jobs = await PrintJob_1.PrintJob.find(filter);
    if (id && jobs.length === 0) {
        throw (0, errorHandler_1.createError)('Order not found', 404, 'ORDER_NOT_FOUND');
    }
    if (id && !['COLLECTED', 'CANCELLED', 'FAILED'].includes(jobs[0].status)) {
        throw (0, errorHandler_1.createError)('Only completed, cancelled, or failed order PDFs can be deleted', 400, 'ORDER_STILL_ACTIVE');
    }
    let deletedFiles = 0;
    let cleanedOrders = 0;
    for (const job of jobs) {
        const removed = await (0, documentCleanup_1.purgeJobDocuments)(job);
        if (removed > 0) {
            deletedFiles += removed;
            cleanedOrders += 1;
        }
    }
    await logAction(req.user._id, 'DELETE_COMPLETED_PDFS', 'PrintJob', id || undefined, {
        cleanedOrders,
        deletedFiles,
    });
    res.json({
        success: true,
        message: deletedFiles > 0
            ? `Deleted ${deletedFiles} PDF file(s) from ${cleanedOrders} completed order(s).`
            : 'All completed order PDFs are already cleaned up.',
        data: { deletedFiles, cleanedOrders },
    });
});
// ─── 6. Payments ──────────────────────────────────────────────────────────────
exports.getAdminPayments = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { status, search, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status && status !== 'ALL')
        filter.status = status;
    if (search && typeof search === 'string' && search.trim()) {
        const q = search.trim();
        const [matchingStudents, matchingJobs] = await Promise.all([
            User_1.User.find({
                role: 'STUDENT',
                $or: [
                    { name: { $regex: q, $options: 'i' } },
                    { phone: { $regex: q, $options: 'i' } },
                    { enrollmentNumber: { $regex: q, $options: 'i' } },
                ],
            })
                .select('_id')
                .lean(),
            PrintJob_1.PrintJob.find({ publicToken: { $regex: q, $options: 'i' } })
                .select('_id')
                .lean(),
        ]);
        filter.$or = [
            { gatewayOrderId: { $regex: q, $options: 'i' } },
            { gatewayPaymentId: { $regex: q, $options: 'i' } },
            ...(matchingStudents.length > 0 ? [{ studentId: { $in: matchingStudents.map((s) => s._id) } }] : []),
            ...(matchingJobs.length > 0 ? [{ printJobId: { $in: matchingJobs.map((j) => j._id) } }] : []),
        ];
    }
    const [payments, total, summaryAgg] = await Promise.all([
        Payment_1.Payment.find(filter)
            .populate('studentId', 'name email phone enrollmentNumber')
            .populate('printJobId', 'publicToken')
            .sort({ createdAt: -1 })
            .skip((Number(page) - 1) * Number(limit))
            .limit(Number(limit))
            .lean(),
        Payment_1.Payment.countDocuments(filter),
        Payment_1.Payment.aggregate([
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 },
                    amount: { $sum: '$amount' },
                },
            },
        ]),
    ]);
    const statusTotals = new Map(summaryAgg.map((item) => [item._id, item]));
    const successStats = statusTotals.get('SUCCESS');
    res.json({
        success: true,
        data: {
            payments,
            total,
            summary: {
                grossProcessed: successStats?.amount || 0,
                successCount: successStats?.count || 0,
                pendingCount: (statusTotals.get('PENDING')?.count || 0) + (statusTotals.get('CREATED')?.count || 0),
                failedCount: (statusTotals.get('FAILED')?.count || 0) + (statusTotals.get('USER_DROPPED')?.count || 0),
                refundedCount: (statusTotals.get('REFUNDED')?.count || 0) + (statusTotals.get('PARTIALLY_REFUNDED')?.count || 0),
            },
        },
    });
});
// ─── 7. Complaints ────────────────────────────────────────────────────────────
exports.getComplaints = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { status, search, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status && status !== 'ALL')
        filter.status = status;
    if (search && typeof search === 'string' && search.trim()) {
        const q = search.trim();
        const [matchingStudents, matchingVendors, matchingOrders] = await Promise.all([
            User_1.User.find({
                role: 'STUDENT',
                $or: [
                    { name: { $regex: q, $options: 'i' } },
                    { phone: { $regex: q, $options: 'i' } },
                    { enrollmentNumber: { $regex: q, $options: 'i' } },
                ],
            })
                .select('_id')
                .lean(),
            Vendor_1.Vendor.find({ shopName: { $regex: q, $options: 'i' } })
                .select('_id')
                .lean(),
            PrintJob_1.PrintJob.find({ publicToken: { $regex: q, $options: 'i' } })
                .select('_id')
                .lean(),
        ]);
        filter.$or = [
            { ticketId: { $regex: q, $options: 'i' } },
            { category: { $regex: q, $options: 'i' } },
            { description: { $regex: q, $options: 'i' } },
            ...(matchingStudents.length > 0 ? [{ studentId: { $in: matchingStudents.map((s) => s._id) } }] : []),
            ...(matchingVendors.length > 0 ? [{ vendorId: { $in: matchingVendors.map((v) => v._id) } }] : []),
            ...(matchingOrders.length > 0 ? [{ orderId: { $in: matchingOrders.map((o) => o._id) } }] : []),
        ];
    }
    const [complaints, total] = await Promise.all([
        Complaint_1.Complaint.find(filter)
            .populate('studentId', 'name email phone enrollmentNumber')
            .populate('vendorId', 'shopName')
            .populate('orderId', 'publicToken')
            .sort({ createdAt: -1 })
            .skip((Number(page) - 1) * Number(limit))
            .limit(Number(limit))
            .lean(),
        Complaint_1.Complaint.countDocuments(filter),
    ]);
    res.json({ success: true, data: { complaints, total } });
});
exports.updateComplaint = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { status, adminNotes } = req.body;
    const updateData = {};
    if (status)
        updateData.status = status;
    if (adminNotes !== undefined)
        updateData.adminNotes = adminNotes;
    if (status === 'RESOLVED')
        updateData.resolvedAt = new Date();
    const complaint = await Complaint_1.Complaint.findByIdAndUpdate(req.params.id, updateData, { new: true })
        .populate('studentId', 'name email phone enrollmentNumber')
        .populate('vendorId', 'shopName')
        .populate('orderId', 'publicToken');
    if (!complaint)
        throw (0, errorHandler_1.createError)('Complaint not found', 404, 'COMPLAINT_NOT_FOUND');
    await logAction(req.user._id, 'UPDATE_COMPLAINT', 'Complaint', req.params.id, { status, adminNotes });
    res.json({ success: true, data: { complaint } });
});
// ─── 8. Analytics ─────────────────────────────────────────────────────────────
exports.getAdminAnalytics = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { period = '7d' } = req.query;
    let from = new Date();
    if (period === 'today') {
        from.setHours(0, 0, 0, 0);
    }
    else if (period === '30d') {
        from.setDate(from.getDate() - 30);
        from.setHours(0, 0, 0, 0);
    }
    else {
        from.setDate(from.getDate() - 7);
        from.setHours(0, 0, 0, 0);
    }
    const paidStatuses = ['PAID', 'QUEUED', 'ACCEPTED', 'PRINTING', 'READY', 'COLLECTED'];
    const [totalJobs, printTypeAgg, statusAgg, pagesAgg, vendorPerformance, studentStats, revenueAgg,] = await Promise.all([
        PrintJob_1.PrintJob.countDocuments({ createdAt: { $gte: from } }),
        PrintJob_1.PrintJob.aggregate([
            { $match: { createdAt: { $gte: from } } },
            { $group: { _id: '$printConfig.colorMode', count: { $sum: 1 }, pages: { $sum: '$printConfig.totalPages' } } },
        ]),
        PrintJob_1.PrintJob.aggregate([
            { $match: { createdAt: { $gte: from } } },
            { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        PrintJob_1.PrintJob.aggregate([
            { $match: { createdAt: { $gte: from } } },
            { $group: { _id: null, totalPages: { $sum: '$printConfig.totalPages' } } },
        ]),
        PrintJob_1.PrintJob.aggregate([
            { $match: { createdAt: { $gte: from } } },
            {
                $group: {
                    _id: '$vendorId',
                    totalJobs: { $sum: 1 },
                    completed: { $sum: { $cond: [{ $eq: ['$status', 'COLLECTED'] }, 1, 0] } },
                    cancelled: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
                },
            },
            { $lookup: { from: 'vendors', localField: '_id', foreignField: '_id', as: 'vendor' } },
            { $unwind: { path: '$vendor', preserveNullAndEmptyArrays: true } },
            { $project: { shopName: '$vendor.shopName', totalJobs: 1, completed: 1, cancelled: 1 } },
        ]),
        PrintJob_1.PrintJob.aggregate([
            { $match: { createdAt: { $gte: from } } },
            { $group: { _id: '$studentId', jobsCount: { $sum: 1 } } },
        ]),
        PrintJob_1.PrintJob.aggregate([
            { $match: { createdAt: { $gte: from }, status: { $in: paidStatuses } } },
            {
                $group: {
                    _id: null,
                    totalRevenue: { $sum: '$pricing.total' },
                    vendorEarnings: { $sum: '$pricing.vendorAmount' },
                    platformFees: { $sum: '$pricing.platformFee' },
                },
            },
        ]),
    ]);
    const totalPages = pagesAgg[0]?.totalPages || 0;
    const bwPages = printTypeAgg.find((p) => p._id === 'BW')?.pages || 0;
    const colorPages = printTypeAgg.find((p) => p._id === 'COLOR')?.pages || 0;
    const avgPagesPerOrder = totalJobs > 0 ? (totalPages / totalJobs).toFixed(1) : '0';
    const activeStudents = studentStats.length;
    const repeatUsers = studentStats.filter((s) => s.jobsCount > 1).length;
    const jobsPerStudent = activeStudents > 0 ? (totalJobs / activeStudents).toFixed(1) : '0';
    const feeDoc = await Settings_1.Settings.findOne({ key: { $in: ['platformFee', 'PLATFORM_FEE'] } }).lean();
    const platformFee = feeDoc?.value !== undefined ? Number(feeDoc.value) : 2;
    const revStats = revenueAgg[0];
    res.json({
        success: true,
        data: {
            period,
            platformFee,
            printActivity: {
                totalJobs,
                totalPages,
                bwPages,
                colorPages,
                avgPagesPerOrder,
            },
            vendorPerformance,
            studentActivity: {
                activeStudents,
                repeatUsers,
                jobsPerStudent,
            },
            statusDistribution: statusAgg,
            revenue: {
                totalRevenue: revStats?.totalRevenue || 0,
                vendorEarnings: revStats?.vendorEarnings || 0,
                platformFees: revStats?.platformFees || 0,
            },
        },
    });
});
// ─── 9. Audit Logs ────────────────────────────────────────────────────────────
exports.getAuditLogs = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const { search, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (search) {
        filter.$or = [
            { action: { $regex: search, $options: 'i' } },
            { entityType: { $regex: search, $options: 'i' } },
            { entityId: { $regex: search, $options: 'i' } },
        ];
    }
    const [logs, total] = await Promise.all([
        AuditLog_1.AuditLog.find(filter)
            .populate('actorId', 'name email role')
            .sort({ createdAt: -1 })
            .skip((Number(page) - 1) * Number(limit))
            .limit(Number(limit))
            .lean(),
        AuditLog_1.AuditLog.countDocuments(filter),
    ]);
    res.json({ success: true, data: { logs, total } });
});
// ─── 10. Settings ─────────────────────────────────────────────────────────────
exports.getAdminSettings = (0, errorHandler_1.asyncHandler)(async (_req, res) => {
    const [settingsDocs, university] = await Promise.all([
        Settings_1.Settings.find().lean(),
        University_1.University.findOne({ code: 'PU' }) || (await University_1.University.findOne()),
    ]);
    const settingsObj = { ...Settings_1.DEFAULT_SETTINGS };
    for (const s of settingsDocs) {
        settingsObj[s.key] = s.value;
    }
    const platformFee = Number(settingsObj.platformFee ?? settingsObj.PLATFORM_FEE ?? 2);
    const maxFileSizeMb = Number(settingsObj.maxFileSizeMb ?? settingsObj.MAX_UPLOAD_SIZE_MB ?? 25);
    const maxPagesLimit = Number(settingsObj.maxPagesLimit ?? settingsObj.MAX_PAGES ?? 200);
    const orderExpiryHours = Number(settingsObj.orderExpiryHours ?? 48);
    const reprintWindowHours = Number(settingsObj.reprintWindowHours ?? 24);
    const supportEmail = String(settingsObj.supportEmail ?? 'support@campusprint.in');
    const unifiedSettings = {
        ...settingsObj,
        platformFee,
        PLATFORM_FEE: platformFee,
        maxFileSizeMb,
        MAX_UPLOAD_SIZE_MB: maxFileSizeMb,
        maxPagesLimit,
        MAX_PAGES: maxPagesLimit,
        orderExpiryHours,
        reprintWindowHours,
        supportEmail,
    };
    res.json({
        success: true,
        data: {
            settings: unifiedSettings,
            university: {
                name: university?.name || 'Parul University',
                code: university?.code || 'PU',
                location: university?.location || 'Vadodara, Gujarat',
            },
        },
    });
});
exports.updateAdminSettings = (0, errorHandler_1.asyncHandler)(async (req, res) => {
    const updates = req.body;
    const normalizedUpdates = { ...updates };
    if (updates.platformFee !== undefined) {
        normalizedUpdates.PLATFORM_FEE = Number(updates.platformFee);
        normalizedUpdates.platformFee = Number(updates.platformFee);
    }
    if (updates.maxFileSizeMb !== undefined) {
        normalizedUpdates.MAX_UPLOAD_SIZE_MB = Number(updates.maxFileSizeMb);
        normalizedUpdates.maxFileSizeMb = Number(updates.maxFileSizeMb);
    }
    if (updates.maxPagesLimit !== undefined) {
        normalizedUpdates.MAX_PAGES = Number(updates.maxPagesLimit);
        normalizedUpdates.maxPagesLimit = Number(updates.maxPagesLimit);
    }
    for (const [key, value] of Object.entries(normalizedUpdates)) {
        await Settings_1.Settings.findOneAndUpdate({ key }, { key, value }, { upsert: true, new: true });
    }
    await logAction(req.user._id, 'ADMIN_UPDATE_SETTINGS', 'Settings', undefined, updates);
    res.json({ success: true, message: 'Settings updated successfully' });
});
//# sourceMappingURL=adminController.js.map