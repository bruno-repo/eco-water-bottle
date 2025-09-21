import { Product } from '../models/Product';

export const seedProducts = async () => {
  try {
    // Check if products already exist
    const existingProducts = await Product.countDocuments();
    if (existingProducts > 0) {
      console.log('Products already exist, skipping seed');
      return;
    }

    const sampleProducts = [
      {
        name: 'EcoBottle Pro 750ml',
        description: 'Premium stainless steel water bottle with double-wall insulation. Keeps drinks cold for 24 hours and hot for 12 hours. Perfect for daily use and outdoor adventures.',
        price: 49.99,
        originalPrice: 69.99,
        images: ['https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&h=400&fit=crop'],
        category: 'water-bottles',
        inStock: true,
        stockQuantity: 100,
        features: [
          'Double-wall insulation',
          'BPA-free materials',
          'Leak-proof design',
          'Dishwasher safe',
          'Lifetime warranty'
        ],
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
        tags: ['premium', 'insulated', 'stainless-steel', 'eco-friendly']
      },
      {
        name: 'EcoBottle Sport 500ml',
        description: 'Lightweight sports bottle perfect for active lifestyles. Easy-grip design with one-handed operation. Ideal for gym, running, and outdoor activities.',
        price: 34.99,
        originalPrice: 44.99,
        images: ['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=400&fit=crop'],
        category: 'water-bottles',
        inStock: true,
        stockQuantity: 150,
        features: [
          'Lightweight design',
          'Easy-grip texture',
          'One-handed operation',
          'Wide mouth opening',
          'Durable construction'
        ],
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
        tags: ['sports', 'lightweight', 'gym', 'running']
      },
      {
        name: 'EcoBottle Family 1L',
        description: 'Large capacity bottle ideal for families and long trips. Spacious design with easy-pour spout. Perfect for sharing and extended use.',
        price: 59.99,
        originalPrice: 79.99,
        images: ['https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&h=400&fit=crop'],
        category: 'water-bottles',
        inStock: true,
        stockQuantity: 75,
        features: [
          'Large capacity',
          'Easy-pour spout',
          'Family-friendly design',
          'Durable materials',
          'Easy to clean'
        ],
        specifications: {
          material: 'Food-grade plastic',
          capacity: '1L (34 fl oz)',
          dimensions: '32cm x 8cm diameter',
          weight: '280g',
          color: 'Forest Green'
        },
        rating: 4.7,
        reviewCount: 634,
        isFeatured: false,
        tags: ['family', 'large-capacity', 'eco-friendly', 'durable']
      },
      {
        name: 'EcoBottle Bamboo Edition',
        description: 'Sustainable bamboo water bottle with natural antibacterial properties. Unique design that combines style with environmental responsibility.',
        price: 42.99,
        images: ['https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&h=400&fit=crop'],
        category: 'eco-friendly',
        inStock: true,
        stockQuantity: 60,
        features: [
          'Bamboo construction',
          'Natural antibacterial',
          'Unique design',
          'Sustainable materials',
          'Lightweight'
        ],
        specifications: {
          material: 'Bamboo and stainless steel',
          capacity: '600ml (20 fl oz)',
          dimensions: '26cm x 6.5cm diameter',
          weight: '220g',
          color: 'Natural Bamboo'
        },
        rating: 4.6,
        reviewCount: 423,
        isFeatured: true,
        tags: ['bamboo', 'sustainable', 'natural', 'eco-friendly']
      }
    ];

    await Product.insertMany(sampleProducts);
    console.log('✅ Sample products seeded successfully');
  } catch (error) {
    console.error('❌ Error seeding products:', error);
  }
};