declare module 'compression' {
  import { Request, Response, NextFunction } from 'express';
  
  interface CompressionOptions {
    filter?: (req: Request, res: Response) => boolean;
    level?: number;
    threshold?: number;
    windowBits?: number;
    memLevel?: number;
    strategy?: number;
    chunkSize?: number;
  }
  
  function compression(options?: CompressionOptions): (req: Request, res: Response, next: NextFunction) => void;
  export = compression;
}