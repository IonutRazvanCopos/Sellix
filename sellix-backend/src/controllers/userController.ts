import { Request, Response } from 'express';
import { AuthRequest } from '../middlewares/authMiddleware';
import {
  findUserByEmail,
  createUser,
  comparePasswords,
  generateToken,
  getUserProfile,
  updateProfile as updateUserProfile,
  getUserListings
} from '../helpers/authHelpers';
import { imageExtension, saveImage } from '../helpers/imageUploads';

export async function register(req: Request, res: Response) {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: 'Enter a valid email and a password of at least 8 characters (max 72 bytes).' });
    }
    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return res.status(409).json({ message: 'Email already used.' });
    }

    const newUser = await createUser(email, password);

    return res.status(201).json({
      message: 'User successfully registered!',
      userId: newUser.id,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Internal error.' });
  }
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body;

  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  try {
    const user = await findUserByEmail(email);
    if (!user) return res.status(401).json({ message: 'Invalid email or password.' });

    const isPasswordValid = await comparePasswords(password, user.password);
    if (!isPasswordValid) return res.status(401).json({ message: 'Invalid email or password.' });

    const token = generateToken(
      user.id,
      user.email ?? '',
      user.username ?? '',
      user.role
    );
    return res.status(200).json({ message: 'Authentication successful!', token });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Internal error.' });
  }
}

export async function getMe(req: AuthRequest, res: Response) {
  try {
    const user = await getUserProfile(req.user!.userId);
    if (!user) {
      return res.status(404).json({ message: 'User does not exist.' });
    }
    res.status(200).json({ user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Internal error.' });
  }
}

export async function updateProfile(req: AuthRequest, res: Response) {
  try {
    const { username, phone, city, county } = req.body;
    let avatarPath: string | undefined;

    const avatar = req.files?.avatar;
    if (avatar) {
      if (Array.isArray(avatar) || !imageExtension(avatar)) {
        return res.status(400).json({ message: 'Avatar must be a JPEG, PNG or WebP image up to 5 MB.' });
      }
      avatarPath = await saveImage(avatar);
    }

    const updatedUser = await updateUserProfile(req.user!.userId, {
      username,
      phone,
      city,
      county,
      ...(avatarPath && { avatar: avatarPath }),
    });

    res.json({ message: 'Profile updated successfully', updatedUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Update failed' });
  }
}

export async function getUserListingsById(req: AuthRequest, res: Response) {
  try {
    const listings = await getUserListings(req.user!.userId);
    res.json(listings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not fetch listings' });
  }
}