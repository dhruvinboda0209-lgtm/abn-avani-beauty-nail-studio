import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';

const BCRYPT_ROUNDS = 12;

function normalizePhone(phone = '') {
  return String(phone).replace(/\D/g, '').slice(0, 15);
}

export function getProfile(req, res) {
  return res.json({
    ok: true,
    user: req.user.toSafeProfile(),
  });
}

export async function updateProfile(req, res, next) {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const phone = normalizePhone(req.body.phone);

    const duplicatePhone = await User.findOne({
      phone,
      _id: { $ne: req.user._id },
    }).lean();

    if (duplicatePhone) {
      return res.status(409).json({
        ok: false,
        message: 'This mobile number is already associated with another account.',
      });
    }

    // Explicitly update ONLY safe personal fields (role is never editable here)
    req.user.fullName = fullName;
    req.user.phone = phone;
    await req.user.save();

    return res.json({
      ok: true,
      user: req.user.toSafeProfile(),
    });
  } catch (err) {
    next(err);
  }
}

export async function updatePassword(req, res, next) {
  try {
    const newPassword = String(req.body.newPassword || '');
    const currentPassword = String(req.body.currentPassword || '');

    const userWithHash = await User.findById(req.user._id).select('+passwordHash');
    if (!userWithHash) {
      return res.status(404).json({ ok: false, message: 'User not found.' });
    }

    if (!currentPassword) {
      return res.status(400).json({
        ok: false,
        message: 'Please enter your current password.',
      });
    }

    const ok = await bcrypt.compare(currentPassword, userWithHash.passwordHash);
    if (!ok) {
      return res.status(400).json({
        ok: false,
        message: 'Your current password is incorrect.',
      });
    }

    userWithHash.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await userWithHash.save();

    return res.json({
      ok: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    next(err);
  }
}

export function getAddresses(req, res) {
  return res.json({
    ok: true,
    addresses: req.user.toSafeAddresses(),
  });
}

export async function addAddress(req, res, next) {
  try {
    const isDefault = Boolean(req.body.isDefault);
    if (isDefault) {
      for (const addr of req.user.addresses) {
        addr.isDefault = false;
      }
    }

    req.user.addresses.push({
      label: String(req.body.label || 'Home').trim().slice(0, 30) || 'Home',
      recipientName: String(req.body.recipientName || '').trim(),
      phone: normalizePhone(req.body.phone),
      addressLine: String(req.body.addressLine || '').trim(),
      city: String(req.body.city || '').trim(),
      pincode: String(req.body.pincode || '').trim(),
      isDefault,
    });

    await req.user.save();

    return res.status(201).json({
      ok: true,
      addresses: req.user.toSafeAddresses(),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateAddress(req, res, next) {
  try {
    const addr = req.user.addresses.id(req.params.id);
    if (!addr) {
      return res.status(404).json({ ok: false, message: 'Address not found.' });
    }

    const isDefault = Boolean(req.body.isDefault);
    if (isDefault) {
      for (const item of req.user.addresses) {
        item.isDefault = false;
      }
    }

    addr.label = String(req.body.label || 'Home').trim().slice(0, 30) || 'Home';
    addr.recipientName = String(req.body.recipientName || '').trim();
    addr.phone = normalizePhone(req.body.phone);
    addr.addressLine = String(req.body.addressLine || '').trim();
    addr.city = String(req.body.city || '').trim();
    addr.pincode = String(req.body.pincode || '').trim();
    addr.isDefault = isDefault;

    await req.user.save();

    return res.json({
      ok: true,
      addresses: req.user.toSafeAddresses(),
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAddress(req, res, next) {
  try {
    const addr = req.user.addresses.id(req.params.id);
    if (!addr) {
      return res.status(404).json({ ok: false, message: 'Address not found.' });
    }

    addr.deleteOne();
    await req.user.save();

    return res.json({
      ok: true,
      addresses: req.user.toSafeAddresses(),
    });
  } catch (err) {
    next(err);
  }
}
