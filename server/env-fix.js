if (process.env.CLOUDINARY_URL && !process.env.CLOUDINARY_URL.startsWith('cloudinary://')) {
  console.warn('Deleting invalid CLOUDINARY_URL environment variable to prevent SDK crash.');
  delete process.env.CLOUDINARY_URL;
}
