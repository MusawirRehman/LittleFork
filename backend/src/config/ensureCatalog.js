import Product from '../models/Product.js';
import { demoProducts } from '../../../frontend/src/data/products.js';

export async function ensureCatalogSeeded() {
  const count = await Product.countDocuments();
  if (count > 0) return 0;
  for (let index = 0; index < demoProducts.length; index += 1) {
    const { name, description, category, price, compareAtPrice, image, rating, reviewCount, badge, stock } = demoProducts[index];
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    await Product.updateOne(
      { slug },
      {
        $setOnInsert: {
          slug,
          name,
          description,
          category,
          price,
          compareAtPrice,
          image,
          rating,
          reviewCount,
          badge,
          stock,
          isActive: true,
          featuredRank: demoProducts.length - index,
          currency: 'PKR',
        },
      },
      { upsert: true },
    );
  }
  console.info(`Seeded ${demoProducts.length} default products into MongoDB.`);
  return demoProducts.length;
}
