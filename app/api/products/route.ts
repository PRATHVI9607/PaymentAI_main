import { NextRequest, NextResponse } from 'next/server';
import { products } from '@/lib/db';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('query')?.toLowerCase();
  const category = searchParams.get('category')?.toLowerCase();

  let filteredProducts = [...products];

  // Filter by category
  if (category) {
    filteredProducts = filteredProducts.filter(
      p => p.category.toLowerCase() === category
    );
  }

  // Filter by search query
  if (query) {
    filteredProducts = filteredProducts.filter(
      p =>
        p.name.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
    );
  }

  return NextResponse.json(filteredProducts);
}
