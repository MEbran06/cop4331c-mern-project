const bcrypt = require('bcryptjs');
const { createToken } = require('../middleware/auth');
const { MODELS, ROLES, findAccountByEmail, findAccountById, toPublicUser } = require('../utils/accounts');
const { Membership, Event, Club } = require('../db_schema');
const { issueCode } = require('../utils/verificationCodes');
const { sendEmail } = require('../utils/email');
// How much work bcrypt does per hash. Each +1 doubles the time it takes,
// which is what makes stolen hashes slow to crack. 10 is a common default.
const SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/users
// Body: { role: 'student' | 'club', name, email, password, description? }
exports.createUser = async (req, res, next) => {
  try {
    const { role, name, email, password, description = '' } = req.body || {};

    // Bad request
    if (!role || !name || !email || !password) {
      return res.status(400).json({ error: 'role, name, email and password are required' });
    }
    // Only 'student' and 'club' exist, so nobody can register as anything else
    if (!ROLES.includes(String(role))) {
      return res.status(400).json({ error: `role must be one of: ${ROLES.join(', ')}` });
    }
    if (!EMAIL_PATTERN.test(String(email))) {
      return res.status(400).json({ error: 'Invalid email address' });
    }
    if (String(password).length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    // Only verified accounts block sign-up. An unverified one is replaced so
    // someone who never finished can start over (this also handles a role change).
    const existing = await findAccountByEmail(email);
    if (existing && existing.account.verified !== false) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }
    if (existing) await existing.account.deleteOne();

    // The schemas store a hash, never the password itself
    const passwordHash = await bcrypt.hash(String(password), SALT_ROUNDS);
    const fields = { name: String(name), email: String(email), passwordHash, verified: false };
    if (role === 'club') fields.description = String(description);

    const account = await MODELS[role].create(fields);

    const code = await issueCode(account.email, 'verify-email');
    await sendEmail({
      to: account.email,
      subject: 'Verify your email',
      text: `Your verification code is ${code}. It expires in 15 minutes.`
    });

    // No token yet: the user gets one after POST /api/auth/verify-email
    const body = { message: 'Account created. Check your email for a verification code.' };
    // Lets the API tests finish verification without reading an inbox.
    // Only ever sent when NODE_ENV is exactly 'test'.
    if (process.env.NODE_ENV === 'test') body.devCode = code;
    res.status(201).json(body);
  } catch (err) {
    next(err);
  }
};

// GET /api/users/:userId
exports.getUser = async (req, res, next) => {
  try {
    const found = await findAccountById(req.params.userId);

    if (!found) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json(toPublicUser(found.account, found.role));
  } catch (err) {
    next(err);
  }
};

// GET /api/users/profile — Fetch current logged-in user's profile and details
exports.getProfile = async (req, res, next) => {
  try {
    const found = await findAccountById(req.userId);
    if (!found) {
      return res.status(404).json({ error: 'User not found' });
    }

    const publicUser = toPublicUser(found.account, found.role);

    if (found.role === 'student') {
      const followedClubs = await Membership.find({ student: req.userId })
        .populate('club', 'name description email')
        .sort({ joinedAt: -1 })
        .lean();

      return res.status(200).json({
        role: 'student',
        user: publicUser,
        followingCount: followedClubs.length,
        following: followedClubs.map((m) => ({
          ...m.club,
          joinedAt: m.joinedAt
        }))
      });
    }

    if (found.role === 'club') {
      const [followerCount, eventCount] = await Promise.all([
        Membership.countDocuments({ club: req.userId }),
        Event.countDocuments({ club: req.userId })
      ]);

      return res.status(200).json({
        role: 'club',
        user: publicUser,
        followerCount,
        eventCount
      });
    }

    res.status(400).json({ error: 'Invalid account role' });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/users/profile
exports.updateProfile = async (req, res, next) => {
  try {
    if (req.userRole !== 'club') {
      return res.status(403).json({ error: 'Only clubs can edit a club profile' });
    }

    const { name, description } = req.body || {};
    const trimmedName = typeof name === 'string' ? name.trim() : '';
    if (!trimmedName) {
      return res.status(400).json({ error: 'name is required' });
    }

    // Only name and description are ever read; everything else is ignored
    const update = { name: trimmedName };
    if (typeof description === 'string') update.description = description.trim();

    const club = await Club.findByIdAndUpdate(req.userId, update, { returnDocument: 'after', runValidators: true });
    if (!club) return res.status(404).json({ error: 'User not found' });

    res.status(200).json(toPublicUser(club, 'club'));
  } catch (err) {
    next(err);
  }
};

// PATCH /api/users/password
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'currentPassword and newPassword are required' });
    }
    if (String(newPassword).length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const found = await findAccountById(req.userId);
    if (!found) return res.status(404).json({ error: 'User not found' });

    // 400, not 401: a 401 would sign the user out in the app
    if (!(await bcrypt.compare(String(currentPassword), found.account.passwordHash))) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    found.account.passwordHash = await bcrypt.hash(String(newPassword), SALT_ROUNDS);
    await found.account.save();

    res.status(204).end();
  } catch (err) {
    next(err);
  }
};
