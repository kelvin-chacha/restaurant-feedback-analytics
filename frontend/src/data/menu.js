const portraitImage = (photoId) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=700&h=900&q=85`;

export const menuItems = [
  { id: 1, name: 'Grilled Salmon', description: 'Atlantic salmon with lemon butter and garden herbs.', price: 24.99, category: 'Main Course', image: portraitImage('photo-1467003909585-2f8a72700288') },
  { id: 2, name: 'Caesar Salad', description: 'Crisp romaine, parmesan, and house-made croutons.', price: 12.99, category: 'Starters', image: portraitImage('photo-1512621776951-a57141f2eefd') },
  { id: 3, name: 'Beef Tenderloin', description: 'Seared tenderloin served with seasonal vegetables.', price: 32.99, category: 'Main Course', image: portraitImage('photo-1544025162-d76694265947') },
  { id: 4, name: 'Mushroom Risotto', description: 'Creamy arborio rice with wild mushrooms and thyme.', price: 18.99, category: 'Main Course', image: portraitImage('photo-1476124369491-e7addf5db371') },
  { id: 5, name: 'Tiramisu', description: 'Espresso-soaked layers with mascarpone cream.', price: 8.99, category: 'Desserts', image: portraitImage('photo-1571877227200-a0d98ea607e9') },
  { id: 6, name: 'Tomato Bruschetta', description: 'Toasted sourdough with ripe tomato and fresh basil.', price: 9.99, category: 'Starters', image: portraitImage('photo-1572695157366-5e585ab2b69f') },
  { id: 7, name: 'Chocolate Lava Cake', description: 'Warm chocolate cake with a soft molten center.', price: 10.99, category: 'Desserts', image: portraitImage('photo-1606313564200-e75d5e30476c') },
  { id: 8, name: 'Chicken Parmigiana', description: 'Golden chicken, tomato sauce, and melted mozzarella.', price: 22.99, category: 'Main Course', image: portraitImage('photo-1632778149955-e80f8ceca2e8') },
  { id: 9, name: 'Margherita Pizza', description: 'Wood-fired dough, tomato, mozzarella, and basil.', price: 16.99, category: 'Main Course', image: portraitImage('photo-1513104890138-7c749659a591') },
  { id: 10, name: 'Herb Roast Chicken', description: 'Slow-roasted chicken with garlic and garden herbs.', price: 21.99, category: 'Main Course', image: portraitImage('photo-1532550907401-a500c9a57435') },
  { id: 11, name: 'Prawn Linguine', description: 'Prawns and linguine tossed in a light lemon sauce.', price: 23.99, category: 'Main Course', image: portraitImage('photo-1551183053-bf91a1d81141') },
  { id: 12, name: 'Avocado Grain Bowl', description: 'Avocado, grains, greens, and a bright citrus dressing.', price: 15.99, category: 'Starters', image: portraitImage('photo-1546069901-ba9599a7e63c') },
  { id: 13, name: 'Classic Cheeseburger', description: 'Grilled beef, sharp cheddar, lettuce, and house sauce.', price: 17.99, category: 'Main Course', image: portraitImage('photo-1568901346375-23c9450c58cd') },
  { id: 14, name: 'Creamy Pappardelle', description: 'Wide ribbons of pasta with parmesan and cracked pepper.', price: 19.99, category: 'Main Course', image: portraitImage('photo-1473093295043-cdd812d0e601') },
  { id: 15, name: 'Crispy Fish Tacos', description: 'Fresh fish, crunchy slaw, and lime crema in warm tortillas.', price: 16.99, category: 'Main Course', image: portraitImage('photo-1551504734-5ee1c4a1479b') },
  { id: 16, name: 'Garden Mezze', description: 'Hummus, seasonal vegetables, olives, and warm flatbread.', price: 14.99, category: 'Starters', image: portraitImage('photo-1547592180-85f173990554') },
  { id: 17, name: 'Seared Steak Frites', description: 'Sliced steak with crisp fries and peppercorn butter.', price: 29.99, category: 'Main Course', image: portraitImage('photo-1558030006-450675393462') },
  { id: 18, name: 'Roasted Vegetable Pizza', description: 'Seasonal vegetables, mozzarella, and basil oil.', price: 18.99, category: 'Main Course', image: portraitImage('photo-1565299624946-b28f40a0ae38') },
  { id: 19, name: 'Vanilla Panna Cotta', description: 'Silky vanilla cream with fresh berries.', price: 8.99, category: 'Desserts', image: portraitImage('photo-1488477181946-6428a0291777') },
  { id: 20, name: 'Seasonal Fruit Tart', description: 'Buttery pastry, vanilla custard, and ripe seasonal fruit.', price: 9.99, category: 'Desserts', image: portraitImage('photo-1563729784474-d77dbb933a9e') },
];
