import express from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthRequest, optionalToken, verifyToken } from '../../middlewares/authMiddleware';
import { imageExtension, saveImage } from '../../helpers/imageUploads';
import { createListing, getMyListings } from '../../controllers/listingController';

const router = express.Router();
const prisma = new PrismaClient();

router.get('/', async (req, res) => {
  try {
    const listings = await prisma.listing.findMany({
      where: {
        approved: true,
        visible: true,
      },
      include: {
        user: {
          select: { username: true, id: true, avatar: true },
        },
        category: {
          select: { name: true },
        },
        subcategory: {
          select: { name: true },
        },
        images: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(listings);
  } catch (error) {
    console.error('Error fetching listings:', error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});


router.get('/profile', verifyToken, async (req: AuthRequest, res) => {
  try {
    const listings = await prisma.listing.findMany({
      where: {
        userId: req.user!.userId,
      },
      include: {
        category: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(listings);
  } catch (error) {
    console.error('Error fetching user listings:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
});

router.post('/', verifyToken, async (req: AuthRequest, res) => {
  const { title, description, price, currency, type, categoryId, subcategoryId } = req.body;
  const files = req.files?.images;
  const imagesArray = files ? (Array.isArray(files) ? files : [files]) : [];
  if (imagesArray.length > 10 || imagesArray.some(img => !imageExtension(img))) {
    return res.status(400).json({ message: 'Maximum 10 JPEG, PNG or WebP images, up to 5 MB each.' });
  }

  if (!title || !description || !price || !currency || !type || !categoryId) {
    return res.status(400).json({ message: 'All fields are required.' });
  }

  try {
    const newListing = await prisma.listing.create({
      data: {
        title,
        description,
        price: Number(price),
        currency,
        type,
        categoryId: Number(categoryId),
        subcategoryId: subcategoryId ? Number(subcategoryId) : null,
        userId: req.user!.userId
      },
    });

    if (files) {
      for (const img of imagesArray) {
        const url = await saveImage(img);

        await prisma.image.create({
          data: {
            url,
            listingId: newListing.id,
          },
        });
      }
    }

    res.status(201).json({ message: 'Listing created', listingId: newListing.id });
  } catch (error) {
    console.error('Error creating listing:', error);
    res.status(500).json({ message: 'Failed to create listing.' });
  }
});

router.get('/me', verifyToken, getMyListings);

router.get('/:id', optionalToken, async (req: AuthRequest, res) => {
  const { id } = req.params;
  try {
    const listing = await prisma.listing.findUnique({
      where: { id: Number(id) },
      include: {
        user: { select: { username: true, id: true, avatar: true } },
        category: true,
        subcategory: true,
        images: true,
      },
    });

    if (!listing || ((!listing.approved || !listing.visible) && req.user?.userId !== listing.userId && req.user?.role !== 'ADMIN')) return res.status(404).json({ message: 'Listing not found' });
    res.json(listing);
  } catch (error) {
    res.status(500).json({ message: 'Something went wrong' });
  }
});


router.put('/:id', verifyToken, async (req: AuthRequest, res) => {
  const listingId = parseInt(req.params.id);
  const { title, description, price, currency, type, categoryId, subcategoryId } = req.body;

  try {
    const existingListing = await prisma.listing.findUnique({ where: { id: listingId } });

    if (!existingListing || existingListing.userId !== req.user!.userId) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const updatedListing = await prisma.listing.update({
      where: { id: listingId },
      data: {
        title,
        description,
        price: Number(price),
        currency,
        type,
        categoryId: Number(categoryId),
        subcategoryId: subcategoryId ? Number(subcategoryId) : null,
        approved: false,
      },
    });

    res.json(updatedListing);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to update listing.' });
  }
});

router.post('/create', verifyToken, createListing);
export default router;