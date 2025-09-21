import { Request, Response } from 'express';
import { body, validationResult, query } from 'express-validator';
import { Product } from '../models/Product';
import { cache } from '../config/redis';
import { gracefulDegradation } from '../middleware/congestionHandler';

export const getProducts = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const category = req.query.category as string;
    const search = req.query.search as string;
    const featured = req.query.featured === 'true';
    const sortBy = req.query.sortBy as string || 'createdAt';
    const sortOrder = req.query.sortOrder as string || 'desc';

    // Check if MongoDB is connected
    if (!Product.db.readyState || Product.db.readyState !== 1) {
      // Return mock data when MongoDB is not available
      const mockProducts = [
        {
          _id: 'mock1',
          name: 'EcoBottle Pro 750ml',
          description: 'Premium stainless steel water bottle with double-wall insulation',
          price: 49.99,
          originalPrice: 69.99,
          images: ['https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&h=400&fit=crop'],
          category: 'water-bottles',
          inStock: true,
          stockQuantity: 100,
          features: ['Double-wall insulation', 'BPA-free materials', 'Leak-proof design'],
          specifications: {
            material: 'Food-grade stainless steel',
            capacity: '750ml (25 fl oz)',
            dimensions: '28cm x 7cm diameter',
            weight: '350g',
            color: 'Stainless Steel'
          },
          rating: 4.9,
          reviewCount: 1247,
          isFeatured: true,
          tags: ['premium', 'insulated', 'stainless-steel'],
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          _id: 'mock2',
          name: 'EcoBottle Sport 500ml',
          description: 'Lightweight sports bottle perfect for active lifestyles',
          price: 34.99,
          originalPrice: 44.99,
          images: ['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=400&fit=crop'],
          category: 'water-bottles',
          inStock: true,
          stockQuantity: 150,
          features: ['Lightweight design', 'Easy-grip texture', 'One-handed operation'],
          specifications: {
            material: 'BPA-free plastic',
            capacity: '500ml (17 fl oz)',
            dimensions: '24cm x 6cm diameter',
            weight: '180g',
            color: 'Clear Blue'
          },
          rating: 4.8,
          reviewCount: 892,
          isFeatured: true,
          tags: ['sports', 'lightweight', 'gym'],
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ];

      const filteredProducts = featured 
        ? mockProducts.filter(p => p.isFeatured)
        : mockProducts;

      const result = {
        products: filteredProducts.slice(0, limit),
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(filteredProducts.length / limit),
          totalProducts: filteredProducts.length,
          hasNext: page < Math.ceil(filteredProducts.length / limit),
          hasPrev: page > 1
        }
      };

      return res.json({
        success: true,
        data: result
      });
    }

    const skip = (page - 1) * limit;

    // Build query
    let query: any = {};
    
    if (category) {
      query.category = category;
    }
    
    if (featured) {
      query.isFeatured = true;
    }
    
    if (search) {
      query.$text = { $search: search };
    }

    // Build sort object
    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Check cache first with optimized key generation
    const cacheKey = cache.generateKey('products', page, limit, category || 'all', search || 'none', featured ? 'true' : 'false', sortBy, sortOrder);
    const cachedData = await cache.get(cacheKey);
    
    if (cachedData) {
      return res.json({
        success: true,
        data: JSON.parse(cachedData),
        cached: true
      });
    }

    // Fetch from database with graceful degradation
    const [products, total] = await gracefulDegradation(
      // Primary operation
      async () => {
        return await Promise.all([
          Product.find(query)
            .sort(sort)
            .skip(skip)
            .limit(limit)
            .lean(),
          Product.countDocuments(query)
        ]);
      },
      // Fallback operation (return cached mock data)
      async () => {
        console.log('Using fallback data due to database issues');
        return [
          [
            {
              _id: 'fallback1',
              name: 'EcoBottle Pro 750ml (Fallback)',
              description: 'Premium stainless steel water bottle with double-wall insulation',
              price: 49.99,
              originalPrice: 69.99,
              images: ['https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&h=400&fit=crop'],
              category: 'water-bottles',
              inStock: true,
              stockQuantity: 100,
              features: ['Double-wall insulation', 'BPA-free materials', 'Leak-proof design'],
              specifications: {
                material: 'Food-grade stainless steel',
                capacity: '750ml (25 fl oz)',
                dimensions: '28cm x 7cm diameter',
                weight: '350g',
                color: 'Stainless Steel'
              },
              rating: 4.9,
              reviewCount: 1247,
              isFeatured: true,
              tags: ['premium', 'insulated', 'stainless-steel'],
              createdAt: new Date(),
              updatedAt: new Date()
            }
          ] as any,
          1
        ];
      },
      cacheKey
    );

    const result = {
      products,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalProducts: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    };

    // Cache the result for 5 minutes with compression
    await cache.set(cacheKey, JSON.stringify(result), 300);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch products' 
    });
  }
};

export const getProductById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Check cache first
    const cacheKey = `product:${id}`;
    const cachedProduct = await cache.get(cacheKey);
    
    if (cachedProduct) {
      return res.json({
        success: true,
        data: { product: JSON.parse(cachedProduct) }
      });
    }

    const product = await Product.findById(id);
    
    if (!product) {
      return res.status(404).json({ 
        success: false, 
        message: 'Product not found' 
      });
    }

    // Cache the product for 10 minutes
    await cache.set(cacheKey, JSON.stringify(product), 600);

    res.json({
      success: true,
      data: { product }
    });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch product' 
    });
  }
};

export const createProduct = async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        errors: errors.array() 
      });
    }

    const product = new Product(req.body);
    await product.save();

    // Clear related caches using pattern matching
    await cache.delPattern('*products*');

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: { product }
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to create product' 
    });
  }
};

export const updateProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        errors: errors.array() 
      });
    }

    const product = await Product.findByIdAndUpdate(
      id, 
      req.body, 
      { new: true, runValidators: true }
    );

    if (!product) {
      return res.status(404).json({ 
        success: false, 
        message: 'Product not found' 
      });
    }

    // Clear caches using pattern matching
    await cache.del(`product:${id}`);
    await cache.delPattern('*products*');

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: { product }
    });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update product' 
    });
  }
};

export const deleteProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      return res.status(404).json({ 
        success: false, 
        message: 'Product not found' 
      });
    }

    // Clear caches using pattern matching
    await cache.del(`product:${id}`);
    await cache.delPattern('*products*');

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to delete product' 
    });
  }
};

export const validateProduct = [
  body('name').trim().isLength({ min: 1 }).withMessage('Product name is required'),
  body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('price').isNumeric().isFloat({ min: 0 }).withMessage('Valid price is required'),
  body('category').isIn(['water-bottles', 'accessories', 'eco-friendly']).withMessage('Valid category is required'),
  body('stockQuantity').isInt({ min: 0 }).withMessage('Valid stock quantity is required'),
  body('specifications.material').trim().isLength({ min: 1 }).withMessage('Material is required'),
  body('specifications.capacity').trim().isLength({ min: 1 }).withMessage('Capacity is required'),
  body('specifications.dimensions').trim().isLength({ min: 1 }).withMessage('Dimensions are required'),
  body('specifications.weight').trim().isLength({ min: 1 }).withMessage('Weight is required'),
  body('specifications.color').trim().isLength({ min: 1 }).withMessage('Color is required')
];