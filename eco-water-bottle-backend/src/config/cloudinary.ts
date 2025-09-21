import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'stream';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

export interface ImageUploadOptions {
  folder?: string;
  transformation?: any;
  public_id?: string;
  overwrite?: boolean;
  resource_type?: 'image' | 'video' | 'raw' | 'auto';
}

export interface OptimizedImageOptions {
  width?: number;
  height?: number;
  quality?: 'auto' | number;
  format?: 'auto' | 'webp' | 'jpg' | 'png';
  crop?: 'fill' | 'fit' | 'scale' | 'crop';
}

class CloudinaryService {
  // Upload image with optimization
  async uploadImage(
    file: Buffer | string, 
    options: ImageUploadOptions = {}
  ): Promise<{
    public_id: string;
    secure_url: string;
    width: number;
    height: number;
    format: string;
    bytes: number;
  }> {
    try {
      const uploadOptions = {
        folder: options.folder || 'ecobottle',
        resource_type: options.resource_type || 'image',
        overwrite: options.overwrite || true,
        transformation: [
          { quality: 'auto', fetch_format: 'auto' },
          ...(options.transformation ? [options.transformation] : [])
        ],
        ...options
      };

      const result = await cloudinary.uploader.upload(
        file as string,
        uploadOptions
      );

      return {
        public_id: result.public_id,
        secure_url: result.secure_url,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes
      };
    } catch (error) {
      console.error('Cloudinary upload error:', error);
      throw new Error('Failed to upload image');
    }
  }

  // Generate optimized image URL
  generateOptimizedUrl(
    publicId: string, 
    options: OptimizedImageOptions = {}
  ): string {
    const transformation = {
      width: options.width,
      height: options.height,
      quality: options.quality || 'auto',
      fetch_format: options.format || 'auto',
      crop: options.crop || 'fill'
    };

    return cloudinary.url(publicId, {
      transformation: [transformation],
      secure: true
    });
  }

  // Generate responsive image URLs
  generateResponsiveUrls(publicId: string): {
    mobile: string;
    tablet: string;
    desktop: string;
    original: string;
  } {
    return {
      mobile: this.generateOptimizedUrl(publicId, { width: 400, height: 400 }),
      tablet: this.generateOptimizedUrl(publicId, { width: 800, height: 800 }),
      desktop: this.generateOptimizedUrl(publicId, { width: 1200, height: 1200 }),
      original: cloudinary.url(publicId, { secure: true })
    };
  }

  // Delete image
  async deleteImage(publicId: string): Promise<boolean> {
    try {
      const result = await cloudinary.uploader.destroy(publicId);
      return result.result === 'ok';
    } catch (error) {
      console.error('Cloudinary delete error:', error);
      return false;
    }
  }

  // Batch upload images
  async uploadMultipleImages(
    files: Array<{ buffer: Buffer; filename: string }>,
    folder: string = 'ecobottle'
  ): Promise<Array<{
    filename: string;
    public_id: string;
    secure_url: string;
    width: number;
    height: number;
    format: string;
    bytes: number;
  }>> {
    const uploadPromises = files.map(async (file) => {
      try {
        const result = await this.uploadImage(file.buffer, {
          folder,
          public_id: file.filename.replace(/\.[^/.]+$/, ''),
          transformation: {
            quality: 'auto',
            fetch_format: 'auto',
            width: 1200,
            height: 1200,
            crop: 'fill'
          }
        });

        return {
          filename: file.filename,
          ...result
        };
      } catch (error) {
        console.error(`Failed to upload ${file.filename}:`, error);
        return null;
      }
    });

    const results = await Promise.all(uploadPromises);
    return results.filter(result => result !== null) as any[];
  }

  // Generate image transformation for different use cases
  getTransformationForUseCase(useCase: 'thumbnail' | 'card' | 'hero' | 'gallery'): any {
    const transformations = {
      thumbnail: {
        width: 150,
        height: 150,
        crop: 'fill',
        quality: 'auto',
        fetch_format: 'auto'
      },
      card: {
        width: 400,
        height: 400,
        crop: 'fill',
        quality: 'auto',
        fetch_format: 'auto'
      },
      hero: {
        width: 1200,
        height: 600,
        crop: 'fill',
        quality: 'auto',
        fetch_format: 'auto'
      },
      gallery: {
        width: 800,
        height: 800,
        crop: 'fill',
        quality: 'auto',
        fetch_format: 'auto'
      }
    };

    return transformations[useCase];
  }

  // Generate srcset for responsive images
  generateSrcSet(publicId: string, sizes: number[] = [400, 800, 1200]): string {
    return sizes
      .map(size => {
        const url = this.generateOptimizedUrl(publicId, { width: size, height: size });
        return `${url} ${size}w`;
      })
      .join(', ');
  }

  // Get image analytics (if Cloudinary analytics is enabled)
  async getImageAnalytics(publicId: string): Promise<any> {
    try {
      const result = await cloudinary.api.resource(publicId, {
        image_metadata: true,
        colors: true,
        faces: true
      });

      return {
        public_id: result.public_id,
        format: result.format,
        width: result.width,
        height: result.height,
        bytes: result.bytes,
        created_at: result.created_at,
        colors: result.colors,
        faces: result.faces,
        metadata: result.image_metadata
      };
    } catch (error) {
      console.error('Failed to get image analytics:', error);
      return null;
    }
  }
}

export const cloudinaryService = new CloudinaryService();

// Middleware for image optimization
export const optimizeImageMiddleware = (options: OptimizedImageOptions = {}) => {
  return (req: any, res: any, next: any) => {
    if (req.body.images && Array.isArray(req.body.images)) {
      req.body.optimizedImages = req.body.images.map((imageUrl: string) => {
        if (imageUrl.includes('cloudinary.com')) {
          const publicId = imageUrl.split('/').pop()?.split('.')[0];
          if (publicId) {
            return cloudinaryService.generateOptimizedUrl(publicId, options);
          }
        }
        return imageUrl;
      });
    }
    next();
  };
};

// Utility function to convert buffer to base64 for Cloudinary
export const bufferToBase64 = (buffer: Buffer): string => {
  return `data:image/jpeg;base64,${buffer.toString('base64')}`;
};

// Utility function to validate image file
export const validateImageFile = (file: any): boolean => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const maxSize = 10 * 1024 * 1024; // 10MB

  return allowedTypes.includes(file.mimetype) && file.size <= maxSize;
};