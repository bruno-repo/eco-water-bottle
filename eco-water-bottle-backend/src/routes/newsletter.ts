import express from 'express';
import { body, validationResult } from 'express-validator';
import { Request, Response } from 'express';

const router = express.Router();

// Newsletter subscription validation
const validateNewsletterSubscription = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('firstName').trim().isLength({ min: 1 }).withMessage('First name is required'),
  body('interests').isArray({ min: 1 }).withMessage('At least one interest is required')
];

// Newsletter subscription endpoint
router.post('/', validateNewsletterSubscription, async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        errors: errors.array() 
      });
    }

    const { email, firstName, interests } = req.body;

    // In a real application, you would:
    // 1. Save to database
    // 2. Send confirmation email
    // 3. Add to email marketing service (Mailchimp, ConvertKit, etc.)

    console.log('Newsletter subscription:', {
      email,
      firstName,
      interests,
      timestamp: new Date().toISOString()
    });

    // Mock success response
    res.status(200).json({
      success: true,
      message: 'Successfully subscribed to newsletter',
      data: {
        id: Math.random().toString(36).substr(2, 9),
        email,
        firstName,
        interests,
        subscribedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Newsletter subscription error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to process subscription' 
    });
  }
});

export default router;