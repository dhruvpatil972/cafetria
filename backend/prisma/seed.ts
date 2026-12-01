import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding The Campus Table database...');

  // 1. Central Application Settings
  const settings = [
    { key: 'brandName', value: 'The Campus Table' },
    { key: 'tagline', value: 'Good Food. Better Days.' },
    { key: 'sampleTaxRate', value: '5.0' },
    {
      key: 'taxDisclaimer',
      value:
        'Configured 5.0% rate is an explicit sample setting for academic demonstration purposes only.',
    },
    { key: 'queueCapacity', value: '50' },
  ];

  for (const s of settings) {
    await prisma.appSetting.upsert({
      where: { key: s.key },
      update: { value: s.value },
      create: s,
    });
  }

  // 2. Role-Based Users
  const demoPasswordHash = await bcrypt.hash('Campus@2026', 10);
  const users = [
    {
      name: 'Dhruv Patil (Admin)',
      email: 'admin@campustable.edu',
      passwordHash: demoPasswordHash,
      role: 'ADMIN',
      active: true,
    },
    {
      name: 'Elina Kejriwal (Counter Staff)',
      email: 'staff@campustable.edu',
      passwordHash: demoPasswordHash,
      role: 'STAFF',
      active: true,
    },
    {
      name: 'Chef Vikram (Kitchen)',
      email: 'kitchen@campustable.edu',
      passwordHash: demoPasswordHash,
      role: 'KITCHEN',
      active: true,
    },
    {
      name: 'Aarav Mehta (Student)',
      email: 'student@campustable.edu',
      passwordHash: demoPasswordHash,
      role: 'CUSTOMER',
      active: true,
    },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, active: u.active },
      create: u,
    });
  }

  // Only perform full data seed if MenuItem table is empty (idempotent safety)
  const existingMenuCount = await prisma.menuItem.count();
  if (existingMenuCount > 0) {
    console.log('Menu and orders already seeded. Skipping sample transaction insert.');
    return;
  }

  // 3. Categories (Breakfast, Lunch, Snacks, Beverages, Desserts, Combos)
  const categoriesData = [
    {
      name: 'Breakfast',
      slug: 'breakfast',
      description: 'Warm morning plates, crisp dosas, sourdough melts, and kettle chai.',
      displayOrder: 1,
      imageUrl: '/images/masala-dosa.jpg',
    },
    {
      name: 'Lunch',
      slug: 'lunch',
      description: 'Hearty campus bowls, griddled kathi wraps, and warm house-spiced mains.',
      displayOrder: 2,
      imageUrl: '/images/paneer-wrap.jpg',
    },
    {
      name: 'Snacks',
      slug: 'snacks',
      description: 'Brioche burgers, rosemary hand-cut fries, and quick break favourites.',
      displayOrder: 3,
      imageUrl: '/images/veg-burger.jpg',
    },
    {
      name: 'Beverages',
      slug: 'beverages',
      description: 'Slow-steeped estate cold brew and aromatic spiced chai.',
      displayOrder: 4,
      imageUrl: '/images/cold-coffee.jpg',
    },
    {
      name: 'Desserts',
      slug: 'desserts',
      description: 'Small-batch dark ganache tarts and silky espresso tiramisu cups.',
      displayOrder: 5,
      imageUrl: '/images/dark-chocolate-tart.jpg',
    },
    {
      name: 'Combos',
      slug: 'combos',
      description: 'Balanced study trays and morning pairings crafted for campus days.',
      displayOrder: 6,
      imageUrl: '/images/campus-combo.jpg',
    },
  ];

  const categories: Record<string, number> = {};
  for (const c of categoriesData) {
    const created = await prisma.category.create({ data: c });
    categories[c.slug] = created.id;
  }

  // 4. Ingredients Inventory
  const ingredientsData = [
    { name: 'Brioche Burger Bun', unit: 'pcs', currentStock: 35, minStockLevel: 8, costPerUnit: 14 },
    { name: 'Herb Veggie Patty', unit: 'pcs', currentStock: 32, minStockLevel: 8, costPerUnit: 22 },
    { name: 'Aged Cheddar Slice', unit: 'slices', currentStock: 50, minStockLevel: 10, costPerUnit: 12 },
    { name: 'Tomato Relish & Greens', unit: 'servings', currentStock: 48, minStockLevel: 10, costPerUnit: 10 },
    { name: 'Spiced Paneer Cubes', unit: 'g', currentStock: 3200, minStockLevel: 600, costPerUnit: 0.35 },
    { name: 'Artisan Flatbread Paratha', unit: 'pcs', currentStock: 34, minStockLevel: 8, costPerUnit: 15 },
    { name: 'Fermented Dosa Batter', unit: 'ladles', currentStock: 40, minStockLevel: 10, costPerUnit: 12 },
    { name: 'Spiced Potato Masala', unit: 'servings', currentStock: 36, minStockLevel: 8, costPerUnit: 14 },
    { name: 'Hand-Cut Potato Fries', unit: 'portions', currentStock: 45, minStockLevel: 10, costPerUnit: 18 },
    { name: 'Estate Cold Brew Concentrate', unit: 'shots', currentStock: 42, minStockLevel: 10, costPerUnit: 18 },
    { name: 'Chilled Oat Cream', unit: 'servings', currentStock: 38, minStockLevel: 8, costPerUnit: 14 },
    { name: 'Sourdough Bread Slices', unit: 'slices', currentStock: 44, minStockLevel: 10, costPerUnit: 12 },
    { name: 'Harvest Roasted Veggies & Grains', unit: 'bowls', currentStock: 24, minStockLevel: 6, costPerUnit: 45 },
    { name: 'Assam Cardamom Tea Blend', unit: 'cups', currentStock: 55, minStockLevel: 12, costPerUnit: 10 },
    { name: 'Sweet Soft Bun Maska', unit: 'pcs', currentStock: 9, minStockLevel: 10, costPerUnit: 16 }, // Deliberate low stock alert
    { name: 'Dark Chocolate Ganache Tart Shell', unit: 'pcs', currentStock: 14, minStockLevel: 6, costPerUnit: 42 },
    { name: 'Mascarpone Espresso Custard', unit: 'cups', currentStock: 7, minStockLevel: 8, costPerUnit: 38 }, // Deliberate low stock alert
    { name: 'Roasted Hazelnuts & Salt', unit: 'servings', currentStock: 30, minStockLevel: 6, costPerUnit: 12 },
  ];

  const ingMap: Record<string, number> = {};
  for (const ing of ingredientsData) {
    const created = await prisma.ingredient.create({ data: ing });
    ingMap[ing.name] = created.id;
  }

  // 5. Menu Items + Explicit Ingredient BOM Recipes
  const menuSeed = [
    {
      code: 1001,
      name: 'Classic Veg Burger',
      slug: 'classic-veg-burger',
      description: 'Toasted sesame brioche bun stacked with herb veggie patty, melted aged cheddar, caramelized onions, and charred tomato relish.',
      price: 80,
      categorySlug: 'snacks',
      imageUrl: '/images/veg-burger.jpg',
      isAvailable: true,
      isSpecial: true,
      prepTimeMinutes: 9,
      recipe: [
        { ingredient: 'Brioche Burger Bun', qty: 1 },
        { ingredient: 'Herb Veggie Patty', qty: 1 },
        { ingredient: 'Aged Cheddar Slice', qty: 1 },
        { ingredient: 'Tomato Relish & Greens', qty: 1 },
      ],
    },
    {
      code: 1002,
      name: 'Smoked Paneer Wrap',
      slug: 'smoked-paneer-wrap',
      description: 'Char-grilled cottage cheese cubes, emerald mint-coriander crema, and pickled red onions rolled inside flaky flatbread.',
      price: 110,
      categorySlug: 'lunch',
      imageUrl: '/images/paneer-wrap.jpg',
      isAvailable: true,
      isSpecial: true,
      prepTimeMinutes: 10,
      recipe: [
        { ingredient: 'Artisan Flatbread Paratha', qty: 1 },
        { ingredient: 'Spiced Paneer Cubes', qty: 120 },
        { ingredient: 'Tomato Relish & Greens', qty: 1 },
      ],
    },
    {
      code: 1003,
      name: 'Crispy Masala Dosa',
      slug: 'crispy-masala-dosa',
      description: 'Golden stone-griddled fermented rice crepe filled with spiced potato masala, served with fresh coconut chutney and tempered sambar.',
      price: 90,
      categorySlug: 'breakfast',
      imageUrl: '/images/masala-dosa.jpg',
      isAvailable: true,
      isSpecial: true,
      prepTimeMinutes: 8,
      recipe: [
        { ingredient: 'Fermented Dosa Batter', qty: 2 },
        { ingredient: 'Spiced Potato Masala', qty: 1 },
      ],
    },
    {
      code: 1004,
      name: 'Rosemary Herb Fries',
      slug: 'rosemary-herb-fries',
      description: 'Double-cooked hand-cut potatoes tossed with toasted rosemary needles, Maldon salt, and house garlic aioli.',
      price: 60,
      categorySlug: 'snacks',
      imageUrl: '/images/herb-fries.jpg',
      isAvailable: true,
      isSpecial: false,
      prepTimeMinutes: 6,
      recipe: [{ ingredient: 'Hand-Cut Potato Fries', qty: 1 }],
    },
    {
      code: 1005,
      name: 'Estate Cold Coffee',
      slug: 'estate-cold-coffee',
      description: 'Single-origin 14-hour steeped cold brew layered over cracked ice with velvety oat cream ribbon swirl.',
      price: 70,
      categorySlug: 'beverages',
      imageUrl: '/images/cold-coffee.jpg',
      isAvailable: true,
      isSpecial: true,
      prepTimeMinutes: 3,
      recipe: [
        { ingredient: 'Estate Cold Brew Concentrate', qty: 1 },
        { ingredient: 'Chilled Oat Cream', qty: 1 },
      ],
    },
    {
      code: 1006,
      name: 'Harvest Chef Bowl',
      slug: 'harvest-chef-bowl',
      description: 'Warm quinoa, roasted heirloom squash, spiced chickpeas, charred kale, and soft-poached egg topped with micro-herbs.',
      price: 150,
      categorySlug: 'lunch',
      imageUrl: '/images/open-kitchen-craft.jpg',
      isAvailable: true,
      isSpecial: true,
      prepTimeMinutes: 12,
      recipe: [
        { ingredient: 'Harvest Roasted Veggies & Grains', qty: 1 },
        { ingredient: 'Tomato Relish & Greens', qty: 1 },
      ],
    },
    {
      code: 1007,
      name: 'Four-Cheese Sourdough Melt',
      slug: 'four-cheese-sourdough-melt',
      description: 'Crisp butter-griddled country sourdough layered with aged cheddar, mozzarella pull, and basil pesto.',
      price: 75,
      categorySlug: 'breakfast',
      imageUrl: '/images/grilled-cheese.jpg',
      isAvailable: true,
      isSpecial: false,
      prepTimeMinutes: 7,
      recipe: [
        { ingredient: 'Sourdough Bread Slices', qty: 2 },
        { ingredient: 'Aged Cheddar Slice', qty: 2 },
      ],
    },
    {
      code: 1008,
      name: 'Cardamom Chai & Bun Maska',
      slug: 'cardamom-chai-bun-maska',
      description: 'Kettle-simmered crushed ginger and cardamom Assam tea served alongside a toasted brioche slathered in cultured butter.',
      price: 65,
      categorySlug: 'breakfast',
      imageUrl: '/images/masala-chai-combo.jpg',
      isAvailable: true,
      isSpecial: false,
      prepTimeMinutes: 4,
      recipe: [
        { ingredient: 'Assam Cardamom Tea Blend', qty: 1 },
        { ingredient: 'Sweet Soft Bun Maska', qty: 1 },
      ],
    },
    {
      code: 1009,
      name: 'Sea-Salt Dark Chocolate Tart',
      slug: 'sea-salt-chocolate-tart',
      description: '70% dark chocolate ganache set inside a crisp cacao sablé shell, finished with roasted hazelnuts and flaky sea salt.',
      price: 120,
      categorySlug: 'desserts',
      imageUrl: '/images/dark-chocolate-tart.jpg',
      isAvailable: true,
      isSpecial: true,
      prepTimeMinutes: 3,
      recipe: [
        { ingredient: 'Dark Chocolate Ganache Tart Shell', qty: 1 },
        { ingredient: 'Roasted Hazelnuts & Salt', qty: 1 },
      ],
    },
    {
      code: 1010,
      name: 'Espresso Tiramisu Cup',
      slug: 'espresso-tiramisu-cup',
      description: 'Layers of estate espresso-soaked savoiardi sponge folded into whipped mascarpone cream and Dutch cocoa dust.',
      price: 115,
      categorySlug: 'desserts',
      imageUrl: '/images/tiramisu-cup.jpg',
      isAvailable: true,
      isSpecial: false,
      prepTimeMinutes: 3,
      recipe: [
        { ingredient: 'Mascarpone Espresso Custard', qty: 1 },
        { ingredient: 'Estate Cold Brew Concentrate', qty: 1 },
      ],
    },
    {
      code: 1011,
      name: 'Campus Study Combo',
      slug: 'campus-study-combo',
      description: 'Signature study platter bundling our Four-Cheese Sourdough Melt, Rosemary Herb Fries, and Estate Cold Coffee.',
      price: 185,
      categorySlug: 'combos',
      imageUrl: '/images/campus-combo.jpg',
      isAvailable: true,
      isSpecial: true,
      prepTimeMinutes: 10,
      recipe: [
        { ingredient: 'Sourdough Bread Slices', qty: 2 },
        { ingredient: 'Aged Cheddar Slice', qty: 2 },
        { ingredient: 'Hand-Cut Potato Fries', qty: 1 },
        { ingredient: 'Estate Cold Brew Concentrate', qty: 1 },
        { ingredient: 'Chilled Oat Cream', qty: 1 },
      ],
    },
  ];

  const menuMap: Record<number, { id: number; name: string; price: number }> = {};
  for (const m of menuSeed) {
    const created = await prisma.menuItem.create({
      data: {
        code: m.code,
        name: m.name,
        slug: m.slug,
        description: m.description,
        price: m.price,
        categoryId: categories[m.categorySlug],
        imageUrl: m.imageUrl,
        isAvailable: m.isAvailable,
        isSpecial: m.isSpecial,
        prepTimeMinutes: m.prepTimeMinutes,
        ingredients: {
          create: m.recipe.map((r) => ({
            ingredientId: ingMap[r.ingredient],
            quantityRequired: r.qty,
          })),
        },
      },
    });
    menuMap[m.code] = { id: created.id, name: created.name, price: created.price };
  }

  // 6. Coupons
  await prisma.coupon.createMany({
    data: [
      {
        code: 'CAMPUS10',
        description: '10% student welcome savings on orders above Rs. 120',
        discountType: 'PERCENT',
        value: 10,
        minOrderAmount: 120,
        active: true,
      },
      {
        code: 'WELCOME25',
        description: 'Flat Rs. 25 off on study platters above Rs. 150',
        discountType: 'FIXED',
        value: 25,
        minOrderAmount: 150,
        active: true,
      },
    ],
  });

  // 7. Realistic Historical Orders (for real Analytics & Feedback) + Live Active Queue Orders
  const studentUser = await prisma.user.findUnique({
    where: { email: 'student@campustable.edu' },
  });

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);
  const daysAgo = (d: number, hourOffset = 0) =>
    new Date(now - d * 24 * 60 * 60 * 1000 + hourOffset * 60 * 60 * 1000);

  const seedOrders = [
    {
      tokenNumber: 5001,
      customerName: 'Ananya Sharma',
      orderType: 'DINE_IN',
      tableNumber: 4,
      status: 'COMPLETED',
      lines: [
        { code: 1001, qty: 2 },
        { code: 1005, qty: 1 },
      ],
      rating: 5,
      comment: 'The brioche burger crust and cold coffee were cafe-grade!',
      createdAt: daysAgo(5, -2),
      completedAt: daysAgo(5, -1.7),
    },
    {
      tokenNumber: 5002,
      customerName: 'Rohan Verma',
      orderType: 'TAKEAWAY',
      tableNumber: null,
      status: 'COMPLETED',
      lines: [
        { code: 1002, qty: 1 },
        { code: 1004, qty: 1 },
      ],
      rating: 4,
      comment: 'Paneer wrap came out piping hot in 8 minutes.',
      createdAt: daysAgo(3, -1),
      completedAt: daysAgo(3, -0.8),
    },
    {
      tokenNumber: 5003,
      customerName: 'Meera Iyer',
      orderType: 'DINE_IN',
      tableNumber: 9,
      status: 'COMPLETED',
      lines: [
        { code: 1006, qty: 1 },
        { code: 1009, qty: 1 },
      ],
      rating: 5,
      comment: 'Love the Harvest Bowl grains and sea-salt tart pairing.',
      createdAt: daysAgo(1, -3),
      completedAt: daysAgo(1, -2.7),
    },
    {
      tokenNumber: 5004,
      customerName: 'Aarav Mehta',
      userId: studentUser?.id,
      orderType: 'DINE_IN',
      tableNumber: 2,
      status: 'COMPLETED',
      lines: [
        { code: 1011, qty: 1 },
        { code: 1008, qty: 1 },
      ],
      rating: 5,
      comment: 'Best study combo spot on campus. Crisp token updates!',
      createdAt: hoursAgo(3),
      completedAt: hoursAgo(2.6),
    },
    {
      tokenNumber: 5005,
      customerName: 'Kabir Sen',
      orderType: 'TAKEAWAY',
      tableNumber: null,
      status: 'COMPLETED',
      lines: [{ code: 1003, qty: 2 }],
      rating: 4,
      comment: 'Authentic crisp masala dosa with fresh coconut chutney.',
      createdAt: hoursAgo(1.5),
      completedAt: hoursAgo(1.2),
    },
    // Two live pending orders sitting in the Kitchen FIFO Queue right now:
    {
      tokenNumber: 5006,
      customerName: 'Nandini Rao',
      orderType: 'DINE_IN',
      tableNumber: 6,
      status: 'PREPARING',
      notes: 'Extra crisp fries, less ice in coffee please',
      lines: [
        { code: 1001, qty: 1 },
        { code: 1004, qty: 1 },
        { code: 1005, qty: 1 },
      ],
      createdAt: hoursAgo(0.2),
      completedAt: null,
    },
    {
      tokenNumber: 5007,
      customerName: 'Devansh Joshi',
      orderType: 'TAKEAWAY',
      tableNumber: null,
      status: 'PLACED',
      notes: 'Pack chutney separately',
      lines: [
        { code: 1003, qty: 1 },
        { code: 1008, qty: 1 },
      ],
      createdAt: hoursAgo(0.05),
      completedAt: null,
    },
  ];

  for (const s of seedOrders) {
    const itemRows = s.lines.map((line) => {
      const m = menuMap[line.code];
      return {
        menuItemId: m.id,
        itemName: m.name,
        unitPrice: m.price,
        quantity: line.qty,
        lineTotal: Number((m.price * line.qty).toFixed(2)),
      };
    });
    const subtotal = itemRows.reduce((acc, row) => acc + row.lineTotal, 0);
    const taxRate = 5.0;
    const taxAmount = Number(((subtotal * taxRate) / 100).toFixed(2));
    const grandTotal = Number((subtotal + taxAmount).toFixed(2));

    const order = await prisma.order.create({
      data: {
        tokenNumber: s.tokenNumber,
        customerName: s.customerName,
        userId: s.userId ?? null,
        orderType: s.orderType,
        tableNumber: s.tableNumber,
        notes: s.notes ?? null,
        status: s.status,
        subtotal,
        discountAmount: 0,
        taxRate,
        taxAmount,
        grandTotal,
        stockReserved: true,
        stockReversed: false,
        paymentStatus: 'PAID',
        paymentMethod: 'COUNTER_UPI',
        createdAt: s.createdAt,
        updatedAt: s.completedAt ?? s.createdAt,
        completedAt: s.completedAt,
        items: { create: itemRows },
        payment: {
          create: {
            amount: grandTotal,
            method: 'COUNTER_UPI',
            status: 'PAID',
            referenceCode: `CT-SEED-${s.tokenNumber}`,
            createdAt: s.createdAt,
          },
        },
        ...(s.rating
          ? {
              feedback: {
                create: {
                  customerName: s.customerName,
                  rating: s.rating,
                  comment: s.comment ?? null,
                  createdAt: s.completedAt ?? s.createdAt,
                },
              },
            }
          : {}),
      },
    });

    // Record stock deduction audit trail for the live active orders so cancellation can cleanly reverse them
    if (s.status !== 'COMPLETED') {
      const recipes = await prisma.menuItemIngredient.findMany({
        where: { menuItemId: { in: itemRows.map((i) => i.menuItemId) } },
        include: { ingredient: true },
      });
      for (const item of itemRows) {
        const itemRecipes = recipes.filter((r) => r.menuItemId === item.menuItemId);
        for (const r of itemRecipes) {
          const delta = Number((r.quantityRequired * item.quantity).toFixed(3));
          const cur = await prisma.ingredient.findUnique({ where: { id: r.ingredientId } });
          if (cur) {
            const next = Math.max(0, Number((cur.currentStock - delta).toFixed(3)));
            await prisma.ingredient.update({
              where: { id: cur.id },
              data: { currentStock: next },
            });
            await prisma.inventoryMovement.create({
              data: {
                ingredientId: cur.id,
                delta: -delta,
                previousStock: cur.currentStock,
                newStock: next,
                reason: 'ORDER_DEDUCT',
                referenceOrderId: order.id,
                notes: `Initial reserved stock for Order #${order.tokenNumber}`,
                createdAt: s.createdAt,
              },
            });
          }
        }
      }
    }
  }

  console.log('Seed completed cleanly for The Campus Table.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
