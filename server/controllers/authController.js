import * as authService from '../services/authService.js';
import * as authMiddleware from '../middleware/authMiddleware.js';

export async function register(req, res) {
  try {
    const { email, password, name } = req.body || {};
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const user = await authService.createUser({ email, password, name });
    const token = await authMiddleware.createToken({ userId: user.id, email: user.email, role: user.role });
    res.status(201).json({ user, token });
  } catch (err) {
    if (err.message === 'EMAIL_IN_USE') {
      return res.status(409).json({ error: 'This email is already registered' });
    }
    res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body || {};
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const dbUser = await authService.findUserByEmail(email);
    if (!dbUser) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const user = await authService.verifyPassword(dbUser, password);
    const token = await authMiddleware.createToken({ userId: user.id, email: user.email, role: user.role });
    res.json({ user, token });
  } catch (err) {
    if (err.message === 'INVALID_CREDENTIALS') {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function me(req, res) {
  try {
    const user = await authService.findUserById(req.userId);
    if (!user) return res.status(401).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error' });
  }
}

/** List users – admins only */
export async function listUsers(req, res) {
  try {
    const users = await authService.listUsers();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function resetUserPassword(req, res) {
  try {
    const { newPassword } = req.body || {};
    if (!newPassword) {
      return res.status(400).json({ error: 'newPassword is required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    await authService.resetPasswordById(req.params.id, newPassword);
    return res.json({ ok: true });
  } catch (err) {
    if (err.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function updateUserRole(req, res) {
  try {
    const { role } = req.body || {};
    if (!role) {
      return res.status(400).json({ error: 'role is required' });
    }
    if (req.params.id === req.userId && role !== 'ADMIN') {
      return res.status(400).json({ error: 'You cannot remove your own admin role' });
    }

    const user = await authService.updateUserRole(req.params.id, role);
    return res.json(user);
  } catch (err) {
    if (err.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ error: 'User not found' });
    }
    if (err.message === 'ENV_ADMIN_CANNOT_BE_DEMOTED') {
      return res.status(400).json({ error: 'This user is configured as admin in ADMIN_EMAILS' });
    }
    if (err.message === 'INVALID_ROLE') {
      return res.status(400).json({ error: 'Role must be ADMIN or PARTNER' });
    }
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}

export async function deleteUser(req, res) {
  try {
    if (req.params.id === req.userId) {
      return res.status(400).json({ error: 'You cannot delete your own user' });
    }

    await authService.deleteUserById(req.params.id);
    return res.status(204).send();
  } catch (err) {
    if (err.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}

/** Admin endpoint: reset user password by email (guarded by ADMIN_RESET_SECRET). */
export async function adminResetPassword(req, res) {
  const adminSecret = process.env.ADMIN_RESET_SECRET;
  if (!adminSecret) {
    return res.status(503).json({ error: 'Admin reset is not configured' });
  }

  const providedSecret = req.headers['x-admin-secret'] || req.body?.adminSecret;
  if (!providedSecret || String(providedSecret) !== adminSecret) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const { email, newPassword } = req.body || {};
    if (!email?.trim() || !newPassword) {
      return res.status(400).json({ error: 'Email and newPassword are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    await authService.resetPasswordByEmail(email, newPassword);
    return res.json({ ok: true });
  } catch (err) {
    if (err.message === 'USER_NOT_FOUND') {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
