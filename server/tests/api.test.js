import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { afterEach, describe, it, mock } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_abn_studio_verification_only_12345';

const { createApp, probePortStatus } = await import('../server.js');
const { syncInitialAdminFromEnv } = await import('../config/bootstrapAdmin.js');
const { isDatabaseConfigured } = await import('../config/db.js');
const { hasValidImageSignature } = await import('../middleware/uploadMiddleware.js');
const { Appointment } = await import('../models/Appointment.js');
const { BusinessSettings } = await import('../models/BusinessSettings.js');
const { Order } = await import('../models/Order.js');
const { PaymentSession } = await import('../models/PaymentSession.js');
const { Product } = await import('../models/Product.js');
const { Service } = await import('../models/Service.js');
const { User } = await import('../models/User.js');

const app = createApp();

afterEach(() => {
  mock.restoreAll();
});

function stubDbConnected() {
  Object.defineProperty(mongoose.connection, 'readyState', {
    value: 1,
    configurable: true,
  });
}

function stubDbDisconnected() {
  Object.defineProperty(mongoose.connection, 'readyState', {
    value: 0,
    configurable: true,
  });
}

function buildUserDoc({
  id,
  fullName,
  email,
  phone,
  passwordHash,
  role = 'customer',
}) {
  return {
    _id: new mongoose.Types.ObjectId(id),
    fullName,
    email,
    phone,
    passwordHash,
    role,
    addresses: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    toSafeProfile() {
      return {
        id: this._id.toString(),
        full_name: this.fullName,
        email: this.email,
        phone: this.phone,
        role: this.role,
        created_at: this.createdAt.toISOString(),
        updated_at: this.updatedAt.toISOString(),
      };
    },
    toSafeAddresses() {
      return [];
    },
  };
}

describe('ABN Express + Mongoose API & Security Verification', () => {
  it('1. Rejects placeholder MongoDB URI and truthfully reports 503 when disconnected', async () => {
    process.env.MONGODB_URI = 'mongodb+srv://<username>:<password>@your-cluster.mongodb.net/abn';
    assert.equal(isDatabaseConfigured(), false);
    process.env.MONGODB_URI = 'mongodb+srv://YOUR_USERNAME:YOUR_PASSWORD@YOUR_CLUSTER.mongodb.net/abn_studio';
    assert.equal(isDatabaseConfigured(), false);

    stubDbDisconnected();
    const healthRes = await request(app).get('/api/health');
    assert.equal(healthRes.status, 503);
    assert.equal(healthRes.body.database, 'disconnected');

    const blockedRes = await request(app).get('/api/products');
    assert.equal(blockedRes.status, 503);
  });

  it('2. Registers customer with bcrypt hash, forces customer role, sets HttpOnly cookie, and blocks admin login for customers', async () => {
    stubDbConnected();
    const custId = '65f111111111111111111111';
    const pwHash = await bcrypt.hash('KavyaPass1', 4);

    mock.method(User, 'findOne', (query) => {
      // Login / duplicate check
      if (query?.$or) {
        return { lean: async () => null };
      }
      if (query?.email === 'kavya@example.com') {
        const doc = buildUserDoc({
          id: custId,
          fullName: 'Kavya Patel',
          email: 'kavya@example.com',
          phone: '9876543210',
          passwordHash: pwHash,
          role: 'customer',
        });
        return {
          select: async () => doc,
        };
      }
      return { select: async () => null, lean: async () => null };
    });

    let capturedRole = null;
    mock.method(User, 'create', async (payload) => {
      capturedRole = payload.role;
      return buildUserDoc({
        id: custId,
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.phone,
        passwordHash: payload.passwordHash,
        role: payload.role,
      });
    });

    const regRes = await request(app).post('/api/auth/register').send({
      fullName: 'Kavya Patel',
      phone: '9876543210',
      email: 'kavya@example.com',
      password: 'KavyaPass1',
      confirmPassword: 'KavyaPass1',
      acceptedTerms: true,
      role: 'admin', // escalation attempt!
    });

    assert.equal(regRes.status, 201);
    assert.equal(capturedRole, 'customer');
    assert.equal(regRes.body.user.role, 'customer');
    const cookies = regRes.headers['set-cookie'] || [];
    assert.ok(cookies.some((c) => c.includes('abn_token=') && c.includes('HttpOnly')));

    // Customer rejected at admin login portal
    const adminLoginAttempt = await request(app)
      .post('/api/auth/admin/login')
      .send({ email: 'kavya@example.com', password: 'KavyaPass1' });
    assert.equal(adminLoginAttempt.status, 403);
  });

  it('3. Blocks customer cookie from /api/admin/* endpoints and admits genuine admin', async () => {
    stubDbConnected();
    const custId = '65f111111111111111111111';
    const adminId = '65f222222222222222222222';

    mock.method(User, 'findById', async (id) => {
      if (String(id) === custId) {
        return buildUserDoc({
          id: custId,
          fullName: 'Kavya',
          email: 'kavya@example.com',
          phone: '9876543210',
          passwordHash: 'x',
          role: 'customer',
        });
      }
      if (String(id) === adminId) {
        return buildUserDoc({
          id: adminId,
          fullName: 'Studio Owner',
          email: 'owner@abn.com',
          phone: '9974253029',
          passwordHash: 'x',
          role: 'admin',
        });
      }
      return null;
    });

    const custToken = jwt.sign({ sub: custId, role: 'customer' }, process.env.JWT_SECRET);
    const forbiddenRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Cookie', [`abn_token=${custToken}`]);
    assert.equal(forbiddenRes.status, 403);

    mock.method(Product, 'countDocuments', async () => 6);
    mock.method(Product, 'aggregate', async () => [{ totalStock: 14 }]);
    mock.method(User, 'countDocuments', async () => 5);
    mock.method(Order, 'countDocuments', async () => 2);
    mock.method(Appointment, 'countDocuments', async () => 3);
    mock.method(Order, 'find', () => ({
      sort: () => ({ limit: async () => [] }),
    }));

    const adminToken = jwt.sign({ sub: adminId, role: 'admin' }, process.env.JWT_SECRET);
    const adminRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Cookie', [`abn_token=${adminToken}`]);
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.stats.totalProducts, 6);
    assert.equal(adminRes.body.stats.totalStock, 14);

    // Unified POST /api/auth/login automatically identifies admin vs customer roles from MongoDB
    const adminHash = await bcrypt.hash('UnifiedAdmin9!', 4);
    const custHash = await bcrypt.hash('UnifiedCust9!', 4);
    mock.restoreAll();
    stubDbConnected();

    const adminUser = buildUserDoc({
      id: adminId,
      fullName: 'Studio Owner',
      email: 'owner@abn.com',
      phone: '9974253029',
      passwordHash: adminHash,
      role: 'admin',
    });
    const custUser = buildUserDoc({
      id: custId,
      fullName: 'Kavya',
      email: 'kavya@example.com',
      phone: '9876543210',
      passwordHash: custHash,
      role: 'customer',
    });

    mock.method(User, 'findOne', (query) => {
      const matched =
        query?.email === 'owner@abn.com'
          ? adminUser
          : query?.email === 'kavya@example.com'
            ? custUser
            : null;
      return Object.assign(Promise.resolve(matched), {
        select: async () => matched,
      });
    });
    mock.method(User, 'findById', async (id) =>
      String(id) === adminId ? adminUser : String(id) === custId ? custUser : null
    );
    mock.method(Product, 'countDocuments', async () => 6);
    mock.method(Product, 'aggregate', async () => [{ totalStock: 14 }]);
    mock.method(User, 'countDocuments', async () => 5);
    mock.method(Order, 'countDocuments', async () => 2);
    mock.method(Order, 'find', () => ({
      sort: () => ({ limit: async () => [] }),
    }));
    mock.method(Appointment, 'countDocuments', async () => 3);

    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'owner@abn.com', password: 'WrongPassword1!' });
    assert.equal(badLogin.status, 401);

    const adminAgentUnified = request.agent(app);
    const unifiedAdminLogin = await adminAgentUnified
      .post('/api/auth/login')
      .send({ email: 'owner@abn.com', password: 'UnifiedAdmin9!' });
    assert.equal(unifiedAdminLogin.status, 200);
    assert.equal(unifiedAdminLogin.body.user.role, 'admin');

    const unifiedAdminDash = await adminAgentUnified.get('/api/admin/dashboard');
    assert.equal(unifiedAdminDash.status, 200);

    const custAgentUnified = request.agent(app);
    const unifiedCustLogin = await custAgentUnified
      .post('/api/auth/login')
      .send({ email: 'kavya@example.com', password: 'UnifiedCust9!' });
    assert.equal(unifiedCustLogin.status, 200);
    assert.equal(unifiedCustLogin.body.user.role, 'customer');

    const custDeniedDash = await custAgentUnified.get('/api/admin/dashboard');
    assert.equal(custDeniedDash.status, 403);
  });

  it('4. Computes order total strictly from database product price and rejects excess stock', async () => {
    stubDbConnected();
    const custId = '65f111111111111111111111';
    const coverId = new mongoose.Types.ObjectId('65f333333333333333333333');

    mock.method(User, 'findById', async () =>
      buildUserDoc({
        id: custId,
        fullName: 'Kavya',
        email: 'kavya@example.com',
        phone: '9876543210',
        passwordHash: 'x',
        role: 'customer',
      })
    );

    mock.method(Product, 'find', async () => [
      {
        _id: coverId,
        name: 'Oxidised Silver Cover',
        category: 'Mobile Covers',
        price: 850,
        customisationCharge: 0,
        stock: 2,
        imageUrl: '/images/covers/silver-radha-krishna-traditional-cover.webp',
      },
    ]);

    // Attempting qty=5 when stock=2 fails with 409
    const token = jwt.sign({ sub: custId, role: 'customer' }, process.env.JWT_SECRET);
    const overStockRes = await request(app)
      .post('/api/orders')
      .set('Cookie', [`abn_token=${token}`])
      .send({
        customerName: 'Kavya Patel',
        customerPhone: '9876543210',
        deliveryAddress: '12 Heritage Residency, Rajkot',
        city: 'Rajkot',
        pincode: '360001',
        items: [
          {
            productId: coverId.toString(),
            quantity: 5,
            customisation: { kind: 'cover', mobileModel: 'iPhone 15', customisationRequirements: '' },
          },
        ],
      });
    assert.equal(overStockRes.status, 409);

    mock.method(BusinessSettings, 'findOne', () => ({
      lean: async () => ({ deliveryChargeAmount: 50, freeDeliveryThreshold: 0 }),
    }));
    mock.method(Order, 'findOne', async () => null);
    mock.method(Product, 'findOneAndUpdate', async () => ({
      _id: coverId,
      stock: 0,
      category: 'Mobile Covers',
    }));

    let createdOrderDoc = null;
    mock.method(Order, 'create', async (doc) => {
      createdOrderDoc = {
        ...doc,
        _id: new mongoose.Types.ObjectId('65f444444444444444444444'),
        items: doc.items.map((it) => ({
          ...it,
          _id: new mongoose.Types.ObjectId(),
        })),
        createdAt: new Date(),
        updatedAt: new Date(),
        toClientShape() {
          return {
            order_reference: this.orderReference,
            subtotal_amount: this.subtotalAmount,
            delivery_charge: this.deliveryCharge,
            total_amount: this.totalAmount,
            payment_method: this.paymentMethod,
            payment_status: this.paymentStatus,
            status: this.status,
            items: this.items,
          };
        },
      };
      return createdOrderDoc;
    });

    const validOrderRes = await request(app)
      .post('/api/orders')
      .set('Cookie', [`abn_token=${token}`])
      .send({
        customerName: 'Kavya Patel',
        customerPhone: '9876543210',
        deliveryAddress: '12 Heritage Residency, Rajkot',
        city: 'Rajkot',
        pincode: '360001',
        totalAmount: 1, // spoofed frontend price!
        items: [
          {
            productId: coverId.toString(),
            quantity: 2,
            unitPrice: 1, // spoofed!
            customisation: {
              kind: 'cover',
              mobileModel: 'iPhone 15 Pro',
              customisationRequirements: 'Lotus charm',
            },
          },
        ],
      });

    assert.equal(validOrderRes.status, 201);
    assert.equal(validOrderRes.body.order.subtotal_amount, 1700);
    assert.equal(validOrderRes.body.order.delivery_charge, 50);
    assert.equal(validOrderRes.body.order.total_amount, 1750);
    assert.equal(validOrderRes.body.order.payment_method, 'COD');
    assert.equal(validOrderRes.body.order.payment_status, 'COD Pending');
    assert.equal(validOrderRes.body.order.status, 'Pending');
  });

  it('5. Validates mandatory address/email and rejects conflicting appointments for the same service, date & slot', async () => {
    stubDbConnected();
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    // Missing required address fails validation with 400
    const missingAddressRes = await request(app).post('/api/appointments').send({
      customerName: 'Riya Jadeja',
      customerPhone: '9876543210',
      customerEmail: 'riya@example.com',
      customerAddress: '',
      appointmentCategory: 'Makeup',
      serviceTitleSnapshot: 'Makeup',
      appointmentDate: tomorrow,
      timeSlot: '11:00 AM',
    });
    assert.equal(missingAddressRes.status, 400);

    mock.method(BusinessSettings, 'findOne', async () => ({
      workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      blockedDates: [],
      blockedSlots: {},
    }));
    mock.method(Service, 'findOne', async () => null);
    mock.method(Appointment, 'findOne', () => ({
      lean: async () => ({ _id: 'existing-booking' }),
    }));

    const conflictRes = await request(app).post('/api/appointments').send({
      customerName: 'Riya Jadeja',
      customerPhone: '9876543210',
      customerEmail: 'riya@example.com',
      customerAddress: '18 Silver Arch, 150ft Ring Road, Rajkot 360005',
      appointmentCategory: 'Makeup',
      serviceTitleSnapshot: 'Makeup',
      appointmentDate: tomorrow,
      timeSlot: '11:00 AM',
    });

    assert.equal(conflictRes.status, 409);
  });

  it('6. Rejects spoofed file upload magic bytes cleanly', () => {
    const fakePng = Buffer.from('<script>alert(1)</script>not-an-image');
    assert.equal(hasValidImageSignature(fakePng), false);

    const realPngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    assert.equal(hasValidImageSignature(realPngHeader), true);
  });

  it('7. Safely detects existing ABN server instance vs unrelated TCP server on a port', async () => {
    stubDbDisconnected();
    const srv = app.listen(0);
    const { port } = srv.address();

    try {
      const result = await probePortStatus(port);
      assert.equal(result.inUse, true);
      assert.equal(result.isAbnInstance, true);
      assert.equal(result.healthStatus, 503);
    } finally {
      await new Promise((resolve) => srv.close(resolve));
    }

    const freeResult = await probePortStatus(port);
    assert.equal(freeResult.inUse, false);
  });

  it('8. Supports Remember-Me sessions, duplicate email errors, Change Password, SMTP reset & single-use tokens, and dev LAN CORS', async () => {
    stubDbConnected();
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSmtp = {
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      secure: process.env.SMTP_SECURE,
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
      from: process.env.SMTP_FROM,
    };

    try {
      const uid = '65f777777777777777777777';
      let currentHash = await bcrypt.hash('OldPass123', 4);
      let storedResetHash = null;
      let storedResetExpires = null;

      const userRecord = {
        _id: new mongoose.Types.ObjectId(uid),
        fullName: 'Meera Shah',
        email: 'meera@example.com',
        phone: '9876501234',
        role: 'customer',
        addresses: [],
        get passwordHash() {
          return currentHash;
        },
        set passwordHash(v) {
          currentHash = v;
        },
        get resetPasswordTokenHash() {
          return storedResetHash;
        },
        set resetPasswordTokenHash(v) {
          storedResetHash = v;
        },
        get resetPasswordExpiresAt() {
          return storedResetExpires;
        },
        set resetPasswordExpiresAt(v) {
          storedResetExpires = v;
        },
        createdAt: new Date(),
        updatedAt: new Date(),
        async save() {
          return this;
        },
        toSafeProfile() {
          return {
            id: this._id.toString(),
            full_name: this.fullName,
            email: this.email,
            phone: this.phone,
            role: this.role,
          };
        },
        toSafeAddresses() {
          return [];
        },
      };

      mock.method(User, 'findById', (id) => {
        if (String(id) !== uid) {
          return { select: async () => null };
        }
        return Object.assign(Promise.resolve(userRecord), {
          select: async () => userRecord,
        });
      });

      mock.method(User, 'findOne', (query) => {
        if (query?.$or) {
          return {
            lean: async () =>
              query.$or.some((cond) => cond.email === userRecord.email)
                ? { email: userRecord.email, phone: userRecord.phone }
                : null,
          };
        }
        if (query?.resetPasswordTokenHash) {
          const validMatch =
            storedResetHash === query.resetPasswordTokenHash &&
            storedResetExpires &&
            storedResetExpires.getTime() > Date.now();
          const matchedDoc = validMatch ? userRecord : null;
          return {
            select: () => ({
              lean: async () => matchedDoc,
              then: (res, rej) => Promise.resolve(matchedDoc).then(res, rej),
            }),
            then: (res, rej) => Promise.resolve(matchedDoc).then(res, rej),
          };
        }
        if (query?.email === userRecord.email) {
          return Object.assign(Promise.resolve(userRecord), {
            select: async () => userRecord,
          });
        }
        return Object.assign(Promise.resolve(null), {
          select: async () => null,
        });
      });

      // A. Duplicate email registration -> 409
      const dupRes = await request(app).post('/api/auth/register').send({
        fullName: 'Another User',
        phone: '9999900001',
        email: 'meera@example.com',
        password: 'NewPass123',
        confirmPassword: 'NewPass123',
        acceptedTerms: true,
      });
      assert.equal(dupRes.status, 409);

      // B. Remember-Me cookie vs session cookie + wrong password
      const badLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'meera@example.com', password: 'WrongPassword1' });
      assert.equal(badLogin.status, 401);

      const persistLogin = await request(app).post('/api/auth/login').send({
        email: 'meera@example.com',
        password: 'OldPass123',
        rememberMe: true,
      });
      assert.equal(persistLogin.status, 200);
      assert.ok(
        (persistLogin.headers['set-cookie'] || []).some((c) =>
          c.includes('Max-Age=')
        )
      );

      const sessionLogin = await request(app).post('/api/auth/login').send({
        email: 'meera@example.com',
        password: 'OldPass123',
        rememberMe: false,
      });
      assert.equal(sessionLogin.status, 200);
      assert.ok(
        (sessionLogin.headers['set-cookie'] || []).every(
          (c) => !c.includes('Max-Age=')
        )
      );

      // C. Change Password requires valid current password
      const authToken = jwt.sign(
        { sub: uid, role: 'customer' },
        process.env.JWT_SECRET
      );
      const wrongCurrentPw = await request(app)
        .put('/api/users/password')
        .set('Cookie', [`abn_token=${authToken}`])
        .send({
          currentPassword: 'NotCurrent1',
          newPassword: 'ChangedPass1',
        });
      assert.equal(wrongCurrentPw.status, 400);

      const okPwChange = await request(app)
        .put('/api/users/password')
        .set('Cookie', [`abn_token=${authToken}`])
        .send({
          currentPassword: 'OldPass123',
          newPassword: 'ChangedPass1',
        });
      assert.equal(okPwChange.status, 200);
      assert.equal(await bcrypt.compare('ChangedPass1', currentHash), true);

      // D. Forgot Password rejects cleanly without SMTP credentials (no misleading internal env hint)
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      const smtpDownRes = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'meera@example.com' });
      assert.equal(smtpDownRes.status, 503);
      assert.equal(
        /SMTP_\* missing/i.test(smtpDownRes.body.message || ''),
        false
      );

      // E. Configure SMTP, trigger Forgot Password -> stores SHA-256 hash, sends mail, prevents enumeration
      process.env.SMTP_HOST = 'smtp.gmail.com';
      process.env.SMTP_PORT = '587';
      process.env.SMTP_SECURE = 'false';
      process.env.SMTP_USER = 'studio.alerts@gmail.com';
      process.env.SMTP_PASS = 'abcdefghijklmnop';
      process.env.SMTP_FROM = 'studio.alerts@gmail.com';

      const sentMails = [];
      mock.method(nodemailer, 'createTransport', () => ({
        async sendMail(opts) {
          sentMails.push(opts);
          return { messageId: 'test-msg-1' };
        },
      }));

      // Nonexistent email still returns 200 and sends zero mails
      const unknownEmailRes = await request(app)
        .post('/api/auth/forgot-password')
        .set('Origin', 'http://10.39.149.222:5173')
        .send({ email: 'nobody@example.com' });
      assert.equal(unknownEmailRes.status, 200);
      assert.equal(sentMails.length, 0);

      // Registered email from mobile LAN origin gets LAN link
      const forgotOkRes = await request(app)
        .post('/api/auth/forgot-password')
        .set('Origin', 'http://10.39.149.222:5173')
        .send({ email: 'meera@example.com' });
      assert.equal(forgotOkRes.status, 200);
      assert.equal(sentMails.length, 1);

      const urlMatch = String(sentMails[0].text).match(
        /(http:\/\/[^\s]+\/reset-password\?token=([a-f0-9]+))/i
      );
      assert.ok(urlMatch, 'Reset URL missing from dispatched email');
      assert.ok(urlMatch[1].startsWith('http://10.39.149.222:5173/'));
      const rawToken = urlMatch[2];
      assert.notEqual(storedResetHash, rawToken);
      assert.equal(
        storedResetHash,
        crypto.createHash('sha256').update(rawToken).digest('hex')
      );

      // Validate active token -> 200
      const validateOk = await request(app)
        .get('/api/auth/reset-password/validate')
        .query({ token: rawToken });
      assert.equal(validateOk.status, 200);

      // Reset password -> succeeds, clears token, allows login with new password, blocks reuse!
      const resetOk = await request(app).post('/api/auth/reset-password').send({
        token: rawToken,
        password: 'FreshPassword9',
        confirmPassword: 'FreshPassword9',
      });
      assert.equal(resetOk.status, 200);
      assert.equal(storedResetHash, null);

      const reuseBlocked = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: rawToken,
          password: 'AnotherPassword9',
          confirmPassword: 'AnotherPassword9',
        });
      assert.equal(reuseBlocked.status, 400);

      const newPwLogin = await request(app).post('/api/auth/login').send({
        email: 'meera@example.com',
        password: 'FreshPassword9',
      });
      assert.equal(newPwLogin.status, 200);

      // Expired token validation -> 400
      storedResetHash = crypto
        .createHash('sha256')
        .update('expiredtokenvalue1234567890')
        .digest('hex');
      storedResetExpires = new Date(Date.now() - 60_000);
      const expiredValidate = await request(app)
        .get('/api/auth/reset-password/validate')
        .query({ token: 'expiredtokenvalue1234567890' });
      assert.equal(expiredValidate.status, 400);

      // F. Dev LAN IP origin permitted cleanly in development CORS; malicious origin blocked
      process.env.NODE_ENV = 'development';
      const lanCorsOk = await request(app)
        .get('/api/health')
        .set('Origin', 'http://10.39.149.222:5173');
      assert.equal(lanCorsOk.status, 200);
      assert.equal(
        lanCorsOk.headers['access-control-allow-origin'],
        'http://10.39.149.222:5173'
      );

      const evilCors = await request(app)
        .get('/api/health')
        .set('Origin', 'https://untrusted-phishing.example');
      assert.equal(evilCors.status, 403);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      Object.entries({
        SMTP_HOST: prevSmtp.host,
        SMTP_PORT: prevSmtp.port,
        SMTP_SECURE: prevSmtp.secure,
        SMTP_USER: prevSmtp.user,
        SMTP_PASS: prevSmtp.pass,
        SMTP_FROM: prevSmtp.from,
      }).forEach(([key, val]) => {
        if (val === undefined) delete process.env[key];
        else process.env[key] = val;
      });
    }
  });

  it('9. Provisions initial admin from env, enforces isActive, validates discount/base64 images, manages 8-stage orders/delivery, analytics & SMTP notifications', async () => {
    stubDbConnected();
    const prevEnv = {
      ADMIN_EMAIL: process.env.ADMIN_EMAIL,
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASS: process.env.SMTP_PASS,
    };

    try {
      const adminId = '65fa88888888888888888888';
      const custId = '65fa99999999999999999999';
      let savedAdminDoc = null;

      mock.method(User, 'findOne', async (query) => {
        if (query?.email === 'boss@avanibeauty.com') {
          return savedAdminDoc;
        }
        return null;
      });
      mock.method(User, 'create', async (doc) => {
        savedAdminDoc = {
          _id: new mongoose.Types.ObjectId(adminId),
          ...doc,
          addresses: [],
          createdAt: new Date(),
          updatedAt: new Date(),
          async save() {
            return this;
          },
          toSafeProfile() {
            return {
              id: this._id.toString(),
              full_name: this.fullName,
              email: this.email,
              phone: this.phone,
              role: this.role,
              is_active: this.isActive,
            };
          },
          toSafeAddresses() {
            return [];
          },
        };
        return savedAdminDoc;
      });

      process.env.ADMIN_EMAIL = 'boss@avanibeauty.com';
      process.env.ADMIN_PASSWORD = 'AdminBootstrap9!';
      const bootRes1 = await syncInitialAdminFromEnv();
      assert.equal(bootRes1.status, 'created');
      assert.equal(savedAdminDoc.role, 'admin');
      assert.ok(
        await bcrypt.compare('AdminBootstrap9!', savedAdminDoc.passwordHash)
      );

      // Re-running does not overwrite admin password changes
      const bootRes2 = await syncInitialAdminFromEnv();
      assert.equal(bootRes2.status, 'already_admin');

      const custHash = await bcrypt.hash('CustPass9', 4);
      const custDoc = buildUserDoc({
        id: custId,
        fullName: 'Inactive Tester',
        email: 'inactive@example.com',
        phone: '9876509988',
        passwordHash: custHash,
        role: 'customer',
      });
      custDoc.isActive = false;
      custDoc.save = async function () {
        return this;
      };

      mock.restoreAll();
      stubDbConnected();

      mock.method(User, 'findById', (id) => {
        const doc =
          String(id) === adminId
            ? savedAdminDoc
            : String(id) === custId
              ? custDoc
              : null;
        return {
          select: async () => doc,
          then: (res, rej) => Promise.resolve(doc).then(res, rej),
        };
      });

      mock.method(User, 'findOne', (query) => {
        const doc =
          query?.email === 'boss@avanibeauty.com'
            ? savedAdminDoc
            : query?.email === 'inactive@example.com'
              ? custDoc
              : null;
        return Object.assign(Promise.resolve(doc), {
          select: async () => doc,
        });
      });

      // Deactivated customer blocked with 403 at login
      const inactiveLogin = await request(app).post('/api/auth/login').send({
        email: 'inactive@example.com',
        password: 'CustPass9',
      });
      assert.equal(inactiveLogin.status, 403);

      // Admin logs in
      const adminAgent = request.agent(app);
      const adminLogin = await adminAgent.post('/api/auth/admin/login').send({
        email: 'boss@avanibeauty.com',
        password: 'AdminBootstrap9!',
      });
      assert.equal(adminLogin.status, 200);

      // Rejects base64 data URI product images & discount_price >= price
      const badImgRes = await adminAgent.post('/api/admin/products').send({
        category_kind: 'Mobile Covers',
        name: 'Base64 Rejection Test',
        image_url: 'data:image/png;base64,iVBORw0KGgo=',
        price: 900,
        quantity: 2,
      });
      assert.equal(badImgRes.status, 400);

      const badDiscountRes = await adminAgent.post('/api/admin/products').send({
        category_kind: 'Mobile Covers',
        name: 'Invalid Discount Test',
        image_url: '/images/covers/silver-radha-krishna-traditional-cover.webp',
        price: 900,
        discount_price: 950,
        quantity: 2,
      });
      assert.equal(badDiscountRes.status, 400);

      // Order status, delivery schedule, honest SMTP fallback & customer toggle
      const oid = '65fbbbbbbbbbbbbbbbbbbbbb';
      const orderRecord = {
        _id: new mongoose.Types.ObjectId(oid),
        orderReference: 'ABN-ORD-QA-999',
        userId: new mongoose.Types.ObjectId(custId),
        customerName: 'Inactive Tester',
        customerPhone: '9876509988',
        customerEmail: 'inactive@example.com',
        deliveryAddress: 'Station Road',
        city: 'Rajkot',
        pincode: '360001',
        totalAmount: 750,
        status: 'Pending',
        acceptedAt: null,
        estimatedDispatchDate: null,
        expectedDeliveryDate: null,
        courierName: null,
        trackingNumber: null,
        deliveryNotes: null,
        statusHistory: [{ status: 'Pending', note: 'Placed', updatedAt: new Date() }],
        items: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        async save() {
          return this;
        },
        toClientShape() {
          return {
            id: this._id.toString(),
            order_reference: this.orderReference,
            customer_name: this.customerName,
            customer_email: this.customerEmail,
            status: this.status,
            accepted_at: this.acceptedAt ? this.acceptedAt.toISOString() : null,
            estimated_dispatch_date: this.estimatedDispatchDate,
            expected_delivery_date: this.expectedDeliveryDate,
            courier_name: this.courierName,
            tracking_number: this.trackingNumber,
            delivery_notes: this.deliveryNotes,
            status_history: this.statusHistory,
          };
        },
      };

      mock.method(Order, 'findById', async (id) =>
        String(id) === oid ? orderRecord : null
      );

      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;

      const statusResNoSmtp = await adminAgent
        .patch(`/api/admin/orders/${oid}/status`)
        .send({ status: 'Accepted', adminNotes: 'Confirmed in studio' });
      assert.equal(statusResNoSmtp.status, 200);
      assert.equal(statusResNoSmtp.body.order.status, 'Accepted');
      assert.ok(statusResNoSmtp.body.order.accepted_at);
      assert.equal(statusResNoSmtp.body.notification.sent, false);

      // Delivery schedule save with SMTP enabled sends notification email
      process.env.SMTP_HOST = 'smtp.gmail.com';
      process.env.SMTP_USER = 'studio@avanibeauty.com';
      process.env.SMTP_PASS = 'realpass12345678';
      const sentNotifications = [];
      mock.method(nodemailer, 'createTransport', () => ({
        sendMail: async (mail) => {
          sentNotifications.push(mail);
          return { messageId: '<order-notif@abn>' };
        },
      }));

      const delRes = await adminAgent
        .patch(`/api/admin/orders/${oid}/delivery`)
        .send({
          estimatedDispatchDate: '2027-01-03',
          expectedDeliveryDate: '2027-01-06',
          courierName: 'BlueDart',
          trackingNumber: 'BD-987654',
          deliveryNotes: 'Fragile studio parcel',
          notifyCustomer: true,
        });
      assert.equal(delRes.status, 200);
      assert.equal(delRes.body.order.courier_name, 'BlueDart');
      assert.equal(delRes.body.order.tracking_number, 'BD-987654');
      assert.equal(delRes.body.notification.sent, true);
      assert.equal(sentNotifications.length, 1);

      // Re-activate customer via Admin Customer Status API
      const activateRes = await adminAgent
        .patch(`/api/admin/customers/${custId}/status`)
        .send({ isActive: true });
      assert.equal(activateRes.status, 200);
      assert.equal(custDoc.isActive, true);

      // Analytics aggregation endpoint returns real summary & tables
      mock.method(Order, 'aggregate', async () => []);
      mock.method(Order, 'countDocuments', async () => 1);
      mock.method(Product, 'countDocuments', async () => 9);
      mock.method(User, 'countDocuments', async () => 1);
      const analyticsRes = await adminAgent.get('/api/admin/analytics');
      assert.equal(analyticsRes.status, 200);
      assert.equal(analyticsRes.body.analytics.totalOrders, 1);
      assert.equal(analyticsRes.body.analytics.totalProducts, 9);
    } finally {
      Object.entries(prevEnv).forEach(([k, v]) => {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      });
    }
  });

  it('10. Handles multi-item bills, consultation quote confirmation, Razorpay create/verify/failure/cancel/dedup, and admin COD vs Online payment guardrails', async () => {
    stubDbConnected();
    const prevRzp = {
      id: process.env.RAZORPAY_KEY_ID,
      secret: process.env.RAZORPAY_KEY_SECRET,
    };

    try {
      process.env.RAZORPAY_KEY_ID = 'rzp_test_1234567890ab';
      process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_987654321';

      const custId = '65fc11111111111111111111';
      const adminId = '65fc22222222222222222222';
      const pNailId = new mongoose.Types.ObjectId('65fc33333333333333333333');
      const pQuoteId = new mongoose.Types.ObjectId('65fc44444444444444444444');

      const custDoc = buildUserDoc({
        id: custId,
        fullName: 'Rhea Shah',
        email: 'rhea@example.com',
        phone: '9876501122',
        passwordHash: 'x',
        role: 'customer',
      });
      const adminDoc = buildUserDoc({
        id: adminId,
        fullName: 'ABN Admin',
        email: 'boss@avanibeauty.com',
        phone: '9974253029',
        passwordHash: 'x',
        role: 'admin',
      });

      mock.method(User, 'findById', async (id) =>
        String(id) === custId ? custDoc : String(id) === adminId ? adminDoc : null
      );
      mock.method(BusinessSettings, 'findOne', () => ({
        lean: async () => ({ deliveryChargeAmount: 50, freeDeliveryThreshold: 0 }),
      }));

      const productsCatalog = [
        {
          _id: pNailId,
          name: 'Champagne Nails',
          category: 'Press-On Nails',
          price: 1000,
          discountPrice: 800,
          customisationCharge: 50,
          stock: 6,
          imageUrl: '/images/nails/blush-pink-bow-cat-eye-nails.webp',
        },
        {
          _id: pQuoteId,
          name: 'Custom Heritage Bridal Set',
          category: 'Press-On Nails',
          price: null,
          discountPrice: null,
          customisationCharge: 0,
          stock: 4,
          imageUrl: '/images/nails/terracotta-swirl-glitter-nails.webp',
        },
      ];

      mock.method(Product, 'find', async (query) => {
        const ids = (query?._id?.$in || []).map(String);
        return productsCatalog.filter((p) => ids.includes(p._id.toString()));
      });
      mock.method(Product, 'findOneAndUpdate', async (query) => {
        const prod = productsCatalog.find(
          (p) => p._id.toString() === String(query._id)
        );
        if (!prod || prod.stock < 1) return null;
        prod.stock -= 1;
        return prod;
      });

      const orderStore = new Map();
      const sessionStore = new Map();

      function wrapOrder(doc) {
        return {
          ...doc,
          async save() {
            orderStore.set(this._id.toString(), this);
            return this;
          },
          toClientShape() {
            return {
              id: this._id.toString(),
              order_reference: this.orderReference,
              customer_name: this.customerName,
              customer_email: this.customerEmail,
              subtotal_amount: this.subtotalAmount,
              discount_amount: this.discountAmount,
              additional_charges: this.additionalCharges,
              delivery_charge: this.deliveryCharge,
              total_amount: this.totalAmount,
              awaiting_price_confirmation: Boolean(this.awaitingPriceConfirmation),
              payment_method: this.paymentMethod,
              payment_status: this.paymentStatus,
              payment_transaction_ref: this.paymentTransactionRef ?? this.razorpayPaymentId ?? null,
              razorpay_order_id: this.razorpayOrderId ?? null,
              razorpay_payment_id: this.razorpayPaymentId ?? null,
              razorpay_signature_verified: Boolean(this.razorpaySignatureVerified),
              payment_failure_reason: this.paymentFailureReason ?? null,
              status: this.status,
              items: this.items.map((it) => ({
                id: it._id.toString(),
                product_name: it.productName,
                quantity: it.quantity,
                unit_price: it.unitPrice,
                line_total: it.lineTotal,
              })),
            };
          },
        };
      }

      mock.method(Order, 'findOne', async (query) => {
        for (const ord of orderStore.values()) {
          if (query?.razorpayPaymentId && ord.razorpayPaymentId === query.razorpayPaymentId) {
            return wrapOrder(ord);
          }
          if (
            query?.userId &&
            query?.idempotencyKey &&
            String(ord.userId) === String(query.userId) &&
            ord.idempotencyKey === query.idempotencyKey
          ) {
            return wrapOrder(ord);
          }
        }
        return null;
      });
      mock.method(Order, 'findById', async (id) => {
        const hit = orderStore.get(String(id));
        return hit ? wrapOrder(hit) : null;
      });
      mock.method(Order, 'findOneAndUpdate', async (query, update) => {
        const hit = orderStore.get(String(query._id));
        if (!hit || (query.paymentStatus?.$ne && hit.paymentStatus === query.paymentStatus.$ne)) {
          return null;
        }
        Object.assign(hit, update.$set || {});
        if (update.$push?.statusHistory) {
          hit.statusHistory.push(update.$push.statusHistory);
        }
        orderStore.set(hit._id.toString(), hit);
        return wrapOrder(hit);
      });
      mock.method(Order, 'create', async (doc) => {
        const oid = new mongoose.Types.ObjectId();
        const stored = {
          ...doc,
          _id: oid,
          items: doc.items.map((it) => ({ ...it, _id: new mongoose.Types.ObjectId() })),
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        orderStore.set(oid.toString(), stored);
        return wrapOrder(stored);
      });
      mock.method(Order, 'updateOne', async (query, update) => {
        const hit = orderStore.get(String(query._id));
        if (hit && update?.$set) Object.assign(hit, update.$set);
      });

      mock.method(PaymentSession, 'create', async (doc) => {
        const stored = {
          ...doc,
          _id: new mongoose.Types.ObjectId(),
          async save() {
            sessionStore.set(this.razorpayOrderId, this);
            return this;
          },
        };
        sessionStore.set(doc.razorpayOrderId, stored);
        return stored;
      });
      mock.method(PaymentSession, 'findOne', async (query) => {
        const s = sessionStore.get(query?.razorpayOrderId);
        if (!s || String(s.userId) !== String(query.userId)) return null;
        return s;
      });

      const custToken = jwt.sign({ sub: custId, role: 'customer' }, process.env.JWT_SECRET);
      const adminToken = jwt.sign({ sub: adminId, role: 'admin' }, process.env.JWT_SECRET);

      // A. Consultation-priced product never calculates ₹0 & blocks Razorpay until confirmed
      const rzpBlockedOnQuote = await request(app)
        .post('/api/orders/razorpay/create')
        .set('Cookie', [`abn_token=${custToken}`])
        .send({
          customerName: 'Rhea Shah',
          customerPhone: '9876501122',
          deliveryAddress: '101 Luxury Lane',
          city: 'Rajkot',
          pincode: '360001',
          items: [{ productId: pQuoteId.toString(), quantity: 1, customisation: { kind: 'press_on', colour: 'Nude', shape: 'Almond', designStyle: 'Bridal', customColour: '', customDesignNote: '', additionalRequirements: '' } }],
        });
      assert.equal(rzpBlockedOnQuote.status, 400);

      const quoteOrderRes = await request(app)
        .post('/api/orders')
        .set('Cookie', [`abn_token=${custToken}`])
        .send({
          customerName: 'Rhea Shah',
          customerPhone: '9876501122',
          deliveryAddress: '101 Luxury Lane',
          city: 'Rajkot',
          pincode: '360001',
          items: [{ productId: pQuoteId.toString(), quantity: 2, customisation: { kind: 'press_on', colour: 'Nude', shape: 'Almond', designStyle: 'Bridal', customColour: '', customDesignNote: '', additionalRequirements: '' } }],
        });
      assert.equal(quoteOrderRes.status, 201);
      assert.equal(quoteOrderRes.body.order.awaiting_price_confirmation, true);
      assert.equal(quoteOrderRes.body.order.total_amount, null);
      assert.equal(quoteOrderRes.body.order.payment_method, 'Awaiting Quote');
      const quoteOrderId = quoteOrderRes.body.order.id;

      // Admin confirms price on consultation order (₹600 x 2 = ₹1200 + ₹50 delivery = ₹1250)
      const qItemId = quoteOrderRes.body.order.items[0].id;
      const confirmQuoteRes = await request(app)
        .patch(`/api/admin/orders/${quoteOrderId}/confirm-price`)
        .set('Cookie', [`abn_token=${adminToken}`])
        .send({ items: [{ itemId: qItemId, unitPrice: 600 }], deliveryCharge: 50 });
      assert.equal(confirmQuoteRes.status, 200);
      assert.equal(confirmQuoteRes.body.order.awaiting_price_confirmation, false);
      assert.equal(confirmQuoteRes.body.order.total_amount, 1250);

      // B. Razorpay create (mock gateway REST API), failed signature, valid signature, duplicate guard
      let rzpCounter = 1;
      mock.method(globalThis, 'fetch', async (url, init) => {
        if (String(url).includes('https://api.razorpay.com/v1/orders')) {
          const parsedBody = JSON.parse(init.body);
          return new Response(
            JSON.stringify({
              id: `order_rzp_${rzpCounter++}`,
              amount: parsedBody.amount,
              currency: 'INR',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        throw new Error(`Unexpected fetch URL in test: ${url}`);
      });

      const rzpCreate = await request(app)
        .post('/api/orders/razorpay/create')
        .set('Cookie', [`abn_token=${custToken}`])
        .send({
          customerName: 'Rhea Shah',
          customerPhone: '9876501122',
          deliveryAddress: '101 Luxury Lane',
          city: 'Rajkot',
          pincode: '360001',
          idempotencyKey: 'idem-online-test-1',
          items: [
            {
              productId: pNailId.toString(),
              quantity: 2,
              customisation: { kind: 'press_on', colour: 'Nude', shape: 'Almond', designStyle: 'Minimal', customColour: '', customDesignNote: '', additionalRequirements: '' },
            },
          ],
        });
      // Price: orig 1000*2=2000, discount 400, custom 50*2=100, delivery 50 => total 1750 => 175000 paise!
      assert.equal(rzpCreate.status, 200);
      assert.equal(rzpCreate.body.amountPaise, 175000);
      assert.equal(rzpCreate.body.bill.subtotalAmount, 2000);
      assert.equal(rzpCreate.body.bill.discountAmount, 400);
      assert.equal(rzpCreate.body.bill.additionalCharges, 100);
      assert.equal(rzpCreate.body.bill.deliveryCharge, 50);
      assert.equal(rzpCreate.body.bill.totalAmount, 1750);
      assert.equal(rzpCreate.body.mode, 'test');

      // Bad signature -> rejected cleanly (400), order NOT created!
      const badVerify = await request(app)
        .post('/api/orders/razorpay/verify')
        .set('Cookie', [`abn_token=${custToken}`])
        .send({
          razorpay_order_id: rzpCreate.body.razorpayOrderId,
          razorpay_payment_id: 'pay_tampered_1',
          razorpay_signature: 'invalid_sig_abc',
        });
      assert.equal(badVerify.status, 400);

      // Valid HMAC signature -> creates Paid order & stores transaction reference!
      const payId = 'pay_valid_test_99';
      const validSig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${rzpCreate.body.razorpayOrderId}|${payId}`)
        .digest('hex');

      const goodVerify = await request(app)
        .post('/api/orders/razorpay/verify')
        .set('Cookie', [`abn_token=${custToken}`])
        .send({
          razorpay_order_id: rzpCreate.body.razorpayOrderId,
          razorpay_payment_id: payId,
          razorpay_signature: validSig,
        });
      assert.equal(goodVerify.status, 201);
      assert.equal(goodVerify.body.order.payment_method, 'ONLINE');
      assert.equal(goodVerify.body.order.payment_status, 'Paid');
      assert.equal(goodVerify.body.order.payment_transaction_ref, payId);
      assert.equal(goodVerify.body.order.total_amount, 1750);

      // Duplicate verify returns idempotent order without re-charging; duplicate idempotencyKey blocked (409)
      const dupVerify = await request(app)
        .post('/api/orders/razorpay/verify')
        .set('Cookie', [`abn_token=${custToken}`])
        .send({
          razorpay_order_id: rzpCreate.body.razorpayOrderId,
          razorpay_payment_id: payId,
          razorpay_signature: validSig,
        });
      assert.equal(dupVerify.status, 200);
      assert.equal(dupVerify.body.duplicate, true);

      const dupCreate = await request(app)
        .post('/api/orders/razorpay/create')
        .set('Cookie', [`abn_token=${custToken}`])
        .send({
          customerName: 'Rhea Shah',
          customerPhone: '9876501122',
          deliveryAddress: '101 Luxury Lane',
          city: 'Rajkot',
          pincode: '360001',
          idempotencyKey: 'idem-online-test-1',
          items: [{ productId: pNailId.toString(), quantity: 1, customisation: { kind: 'press_on', colour: 'Nude', shape: 'Almond', designStyle: 'Minimal', customColour: '', customDesignNote: '', additionalRequirements: '' } }],
        });
      assert.equal(dupCreate.status, 409);

      // Cancellation / failure reporting on quote-confirmed order
      const quotePayCreate = await request(app)
        .post('/api/orders/razorpay/create')
        .set('Cookie', [`abn_token=${custToken}`])
        .send({ existingOrderId: quoteOrderId });
      assert.equal(quotePayCreate.status, 200);
      assert.equal(quotePayCreate.body.amountPaise, 125000);

      const failReport = await request(app)
        .post('/api/orders/razorpay/failure')
        .set('Cookie', [`abn_token=${custToken}`])
        .send({
          razorpay_order_id: quotePayCreate.body.razorpayOrderId,
          reason: 'UPI declined by bank',
          cancelled: false,
        });
      assert.equal(failReport.status, 200);

      // Admin CANNOT manually mark unverified ONLINE order as Paid (403)!
      const forbiddenManualPaid = await request(app)
        .patch(`/api/admin/orders/${quoteOrderId}/payment`)
        .set('Cookie', [`abn_token=${adminToken}`])
        .send({ paymentStatus: 'Paid' });
      assert.equal(forbiddenManualPaid.status, 403);

      // Customer switches confirmed quote order to COD, then Admin marks COD Collected!
      const switchCod = await request(app)
        .post(`/api/orders/${quoteOrderId}/select-cod`)
        .set('Cookie', [`abn_token=${custToken}`]);
      assert.equal(switchCod.status, 200);
      assert.equal(switchCod.body.order.payment_method, 'COD');
      assert.equal(switchCod.body.order.payment_status, 'COD Pending');

      const codCollected = await request(app)
        .patch(`/api/admin/orders/${quoteOrderId}/payment`)
        .set('Cookie', [`abn_token=${adminToken}`])
        .send({ paymentStatus: 'COD Collected' });
      assert.equal(codCollected.status, 200);
      assert.equal(codCollected.body.order.payment_status, 'COD Collected');
    } finally {
      if (prevRzp.id === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = prevRzp.id;
      if (prevRzp.secret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = prevRzp.secret;
    }
  });

  it('11. Supports Bearer token fallback auth and Render-compatible HTTPS email APIs (Brevo / Resend)', async () => {
    stubDbConnected();
    const prevEnv = {
      BREVO_API_KEY: process.env.BREVO_API_KEY,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      EMAIL_FROM: process.env.EMAIL_FROM,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASS: process.env.SMTP_PASS,
    };

    try {
      const uid = '65fd11111111111111111111';
      const userDoc = buildUserDoc({
        id: uid,
        fullName: 'Nisha Patel',
        email: 'nisha@example.com',
        phone: '9876500112',
        passwordHash: await bcrypt.hash('Pass1234', 10),
        role: 'customer',
      });
      userDoc.save = async () => userDoc;
      mock.method(User, 'findById', async (id) =>
        String(id) === uid ? userDoc : null
      );
      mock.method(User, 'findOne', async ({ email }) =>
        email === 'nisha@example.com' ? userDoc : null
      );

      // Login returns token alongside HTTP-only cookie; Bearer header authenticates /api/auth/me cleanly
      const loginStub = mock.method(User, 'findOne', () => ({
        select: async () => userDoc,
      }));
      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'nisha@example.com',
        password: 'Pass1234',
      });
      assert.equal(loginRes.status, 200);
      assert.equal(typeof loginRes.body.token, 'string');
      loginStub.mock.restore();

      const bearerMe = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${loginRes.body.token}`);
      assert.equal(bearerMe.status, 200);
      assert.equal(bearerMe.body.user.email, 'nisha@example.com');

      // Brevo & Resend HTTPS API delivery over port 443 when SMTP is unset (Render Free Web Service path)
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      delete process.env.RESEND_API_KEY;
      process.env.BREVO_API_KEY = 'xkeysib-test-mock-key-only-123456';
      process.env.EMAIL_FROM = 'ABN Studio <studio@avanistudio.test>';

      const healthBrevo = await request(app).get('/api/health');
      assert.equal(healthBrevo.status, 200);
      assert.equal(healthBrevo.body.emailConfigured, true);
      assert.equal(healthBrevo.body.emailProvider, 'brevo');

      const fetchedRequests = [];
      mock.method(globalThis, 'fetch', async (url, init) => {
        fetchedRequests.push({ url: String(url), init });
        return new Response(JSON.stringify({ id: 'msg-1', messageId: 'brevo-msg-1' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      });

      const userFindOneAgain = mock.method(User, 'findOne', async ({ email }) =>
        email === 'nisha@example.com' ? userDoc : null
      );
      const forgotBrevo = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'nisha@example.com' });
      assert.equal(forgotBrevo.status, 200);
      assert.equal(fetchedRequests.length, 1);
      assert.equal(fetchedRequests[0].url, 'https://api.brevo.com/v3/smtp/email');

      // Resend HTTPS API delivery
      process.env.RESEND_API_KEY = 're_test_mock_key_only_123456';
      const healthResend = await request(app).get('/api/health');
      assert.equal(healthResend.status, 200);
      assert.equal(healthResend.body.emailProvider, 'resend');
      const forgotResend = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'nisha@example.com' });
      assert.equal(forgotResend.status, 200);
      assert.equal(fetchedRequests.length, 2);
      assert.equal(fetchedRequests[1].url, 'https://api.resend.com/emails');
      userFindOneAgain.mock.restore();
    } finally {
      Object.entries(prevEnv).forEach(([k, v]) => {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      });
    }
  });
});
