require('dotenv').config();
const assert = require('assert');
const { spawn } = require('child_process');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const Appointment = require('./models/Appointment');

const TEST_PORT = 5055;
const BASE = `http://127.0.0.1:${TEST_PORT}/api/v1`;

async function req(path, { method = 'GET', token, body } = {}) {
  const start = performance.now();
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const ms = Number((performance.now() - start).toFixed(2));
  const data = await res.json();
  return { status: res.status, headers: res.headers, data, ms };
}

async function waitForServer(logs) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${BASE}/doctors`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Server did not start in time. Logs:\n' + logs.join(''));
}

async function run() {
  const logs = [];
  const server = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(TEST_PORT) },
  });
  server.stdout.on('data', (d) => logs.push(d.toString()));
  server.stderr.on('data', (d) => logs.push(d.toString()));

  const cleanupEmails = [];
  const cleanupApptIds = [];

  try {
    await waitForServer(logs);

    // 1. 404 handler
    const r404 = await req('/does-not-exist');
    assert.strictEqual(r404.status, 404);
    assert.strictEqual(r404.data.success, false);

    // 2. Register validation, role-forcing, duplicate 409
    const badReg = await req('/auth/register', {
      method: 'POST',
      body: { name: 'Bad', email: 'bad@test.com', password: 'Password1', phone: '123' },
    });
    assert.strictEqual(badReg.status, 400);

    const p1Email = `p1_${Date.now()}@medislot.test`;
    const p2Email = `p2_${Date.now()}@medislot.test`;
    cleanupEmails.push(p1Email, p2Email);

    const reg1 = await req('/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Patient 1',
        email: p1Email,
        password: 'Password@123',
        phone: '9876543210',
        role: 'admin',
      },
    });
    assert.strictEqual(reg1.status, 201);
    assert.strictEqual(reg1.data.user.role, 'patient');
    assert.strictEqual(reg1.data.user.password, undefined);

    const dupReg = await req('/auth/register', {
      method: 'POST',
      body: { name: 'Dup', email: p1Email, password: 'Password@123', phone: '9876543210' },
    });
    assert.strictEqual(dupReg.status, 409);

    const reg2 = await req('/auth/register', {
      method: 'POST',
      body: { name: 'Test Patient 2', email: p2Email, password: 'Password@123', phone: '9876543211' },
    });
    assert.strictEqual(reg2.status, 201);

    // 3. Login & JWT verification
    const badLogin = await req('/auth/login', {
      method: 'POST',
      body: { email: p1Email, password: 'wrong' },
    });
    assert.strictEqual(badLogin.status, 401);

    const loginP1 = await req('/auth/login', {
      method: 'POST',
      body: { email: p1Email, password: 'Password@123' },
    });
    assert.strictEqual(loginP1.status, 200);
    assert.ok(loginP1.data.token);
    const decoded = jwt.decode(loginP1.data.token);
    assert.strictEqual(decoded.role, 'patient');
    assert.strictEqual(decoded.exp - decoded.iat, 3600);
    const p1Token = loginP1.data.token;

    const loginP2 = await req('/auth/login', {
      method: 'POST',
      body: { email: p2Email, password: 'Password@123' },
    });
    const p2Token = loginP2.data.token;

    const loginDoc = await req('/auth/login', {
      method: 'POST',
      body: { email: 'doctor@medislot.test', password: 'Doctor@123' },
    });
    assert.strictEqual(loginDoc.status, 200);
    assert.strictEqual(loginDoc.data.user.role, 'doctor');
    const docToken = loginDoc.data.token;

    // 4. Doctors cache (3 MISS + 3 HIT) & PATCH invalidation
    const missTimes = [];
    const hitTimes = [];

    // First clear cache via PATCH on first doctor after fetching once
    const initDocs = await req('/doctors');
    assert.strictEqual(initDocs.status, 200);
    assert.ok(initDocs.data.doctors.length >= 3);
    const availDoc = initDocs.data.doctors.find((d) => d.isAvailable);
    const unavailDoc = initDocs.data.doctors.find((d) => !d.isAvailable);
    assert.ok(availDoc && unavailDoc);

    // RBAC checks on PATCH /doctors/:id
    const unauthPatch = await req(`/doctors/${availDoc._id}`, { method: 'PATCH', body: { isAvailable: false } });
    assert.strictEqual(unauthPatch.status, 401);
    const patientPatch = await req(`/doctors/${availDoc._id}`, {
      method: 'PATCH',
      token: p1Token,
      body: { isAvailable: false },
    });
    assert.strictEqual(patientPatch.status, 403);

    // Invalidate cache and run 3 clean MISS -> HIT pairs
    for (let i = 0; i < 3; i++) {
      await req(`/doctors/${availDoc._id}`, {
        method: 'PATCH',
        token: docToken,
        body: { isAvailable: true },
      });
      const miss = await req('/doctors');
      assert.strictEqual(miss.headers.get('x-cache'), 'MISS');
      missTimes.push(miss.ms);

      const hit = await req('/doctors');
      assert.strictEqual(hit.headers.get('x-cache'), 'HIT');
      hitTimes.push(hit.ms);
    }

    // 5. Appointment validations & booking
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

    assert.strictEqual((await req('/appointments', { method: 'POST', body: {} })).status, 401);
    assert.strictEqual(
      (
        await req('/appointments', {
          method: 'POST',
          token: docToken,
          body: { doctorId: availDoc._id, date: tomorrow, timeSlot: '09:00', visitType: 'in-person' },
        })
      ).status,
      403
    );
    assert.strictEqual(
      (
        await req('/appointments', {
          method: 'POST',
          token: p1Token,
          body: { doctorId: 'bad-id', date: tomorrow, timeSlot: '09:00', visitType: 'in-person' },
        })
      ).status,
      400
    );
    assert.strictEqual(
      (
        await req('/appointments', {
          method: 'POST',
          token: p1Token,
          body: { doctorId: availDoc._id, date: yesterday, timeSlot: '09:00', visitType: 'in-person' },
        })
      ).status,
      400
    );
    assert.strictEqual(
      (
        await req('/appointments', {
          method: 'POST',
          token: p1Token,
          body: { doctorId: availDoc._id, date: tomorrow, timeSlot: '15:00', visitType: 'in-person' },
        })
      ).status,
      400
    );
    assert.strictEqual(
      (
        await req('/appointments', {
          method: 'POST',
          token: p1Token,
          body: { doctorId: unavailDoc._id, date: tomorrow, timeSlot: '09:00', visitType: 'in-person' },
        })
      ).status,
      400
    );

    const book1 = await req('/appointments', {
      method: 'POST',
      token: p1Token,
      body: {
        doctorId: availDoc._id,
        date: tomorrow,
        timeSlot: '10:30',
        visitType: 'video',
        fee: 1,
      },
    });
    assert.strictEqual(book1.status, 201);
    assert.strictEqual(book1.data.appointment.fee, Math.round(availDoc.consultationFee * 0.8));
    assert.ok(book1.data.appointment.appointmentNo.startsWith('MS'));
    cleanupApptIds.push(book1.data.appointment._id);

    // Slot clash 409
    const clash = await req('/appointments', {
      method: 'POST',
      token: p2Token,
      body: { doctorId: availDoc._id, date: tomorrow, timeSlot: '10:30', visitType: 'in-person' },
    });
    assert.strictEqual(clash.status, 409);

    // 6. My appointments
    const myAppts = await req('/appointments/my', { token: p1Token });
    assert.strictEqual(myAppts.status, 200);
    assert.strictEqual(myAppts.data.appointments.length, 1);
    assert.strictEqual(myAppts.data.appointments[0].doctorId.name, availDoc.name);

    // 7. Cancel ownership (403), CastError (400), cancel (200), rebook cancelled slot (201)
    const otherCancel = await req(`/appointments/${book1.data.appointment._id}/cancel`, {
      method: 'PATCH',
      token: p2Token,
    });
    assert.strictEqual(otherCancel.status, 403);

    const badIdCancel = await req('/appointments/not-an-objectid/cancel', {
      method: 'PATCH',
      token: p1Token,
    });
    assert.strictEqual(badIdCancel.status, 400);

    const cancel1 = await req(`/appointments/${book1.data.appointment._id}/cancel`, {
      method: 'PATCH',
      token: p1Token,
    });
    assert.strictEqual(cancel1.status, 200);
    assert.strictEqual(cancel1.data.appointment.status, 'cancelled');

    const cancelAgain = await req(`/appointments/${book1.data.appointment._id}/cancel`, {
      method: 'PATCH',
      token: p1Token,
    });
    assert.strictEqual(cancelAgain.status, 400);

    const rebook = await req('/appointments', {
      method: 'POST',
      token: p2Token,
      body: { doctorId: availDoc._id, date: tomorrow, timeSlot: '10:30', visitType: 'in-person' },
    });
    assert.strictEqual(rebook.status, 201);
    cleanupApptIds.push(rebook.data.appointment._id);

    // 8. Doctor list all appointments & status progression
    const docApptsForbidden = await req('/appointments', { token: p2Token });
    assert.strictEqual(docApptsForbidden.status, 403);
    const docAppts = await req('/appointments', { token: docToken });
    assert.strictEqual(docAppts.status, 200);
    assert.ok(docAppts.data.appointments.some((a) => a.patientId && a.patientId.name === 'Test Patient 2'));

    const appt2Id = rebook.data.appointment._id;
    assert.strictEqual(
      (await req(`/appointments/${appt2Id}/status`, { method: 'PATCH', token: p2Token, body: { status: 'checked-in' } })).status,
      403
    );
    assert.strictEqual(
      (await req(`/appointments/${appt2Id}/status`, { method: 'PATCH', token: docToken, body: { status: 'completed' } })).status,
      400
    );
    for (const st of ['checked-in', 'in-consultation', 'completed']) {
      const sRes = await req(`/appointments/${appt2Id}/status`, {
        method: 'PATCH',
        token: docToken,
        body: { status: st },
      });
      assert.strictEqual(sRes.status, 200);
      assert.strictEqual(sRes.data.appointment.status, st);
      assert.strictEqual(sRes.data.appointment.patientId.name, 'Test Patient 2');
    }
    assert.strictEqual(
      (await req(`/appointments/${appt2Id}/status`, { method: 'PATCH', token: docToken, body: { status: 'in-consultation' } })).status,
      400
    );

    // Wait 2.3s for EventEmitter async reminders to finish
    await new Promise((r) => setTimeout(r, 2300));
    const fullLog = logs.join('');
    const postIdx = fullLog.indexOf('[POST] [/api/v1/appointments] [201]');
    const remStartIdx = fullLog.indexOf('[REMINDER] start');
    const remDoneIdx = fullLog.indexOf('[REMINDER] done');
    assert.ok(postIdx !== -1, 'Missing POST 201 requestLogger log');
    assert.ok(remStartIdx !== -1, 'Missing [REMINDER] start log');
    assert.ok(remDoneIdx !== -1, 'Missing [REMINDER] done log');
    assert.ok(postIdx < remDoneIdx, 'POST 201 response must be logged before [REMINDER] done');

    console.log('ALL_TESTS_PASSED');
    console.log('MISS_MS:', JSON.stringify(missTimes));
    console.log('HIT_MS:', JSON.stringify(hitTimes));
    console.log('SAMPLE_REMINDER_LOGS:');
    fullLog
      .split('\n')
      .filter((l) => l.includes('[POST] [/api/v1/appointments]') || l.includes('[REMINDER]'))
      .forEach((l) => console.log('  ' + l));
  } finally {
    server.kill();
    await mongoose.connect(process.env.MONGO_URI);
    if (cleanupApptIds.length) {
      await Appointment.deleteMany({ _id: { $in: cleanupApptIds } });
    }
    if (cleanupEmails.length) {
      await User.deleteMany({ email: { $in: cleanupEmails } });
    }
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('TEST_FAILED:', err);
  process.exit(1);
});
