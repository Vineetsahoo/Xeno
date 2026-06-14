import 'dotenv/config';
import { faker } from '@faker-js/faker';
import { supabase } from './db.js';

const CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Chennai', 'Pune', 'Hyderabad', 'Kolkata', 'Ahmedabad'];

async function seed() {
  console.log('Seeding customers...');

  const customers = Array.from({ length: 60 }).map(() => ({
    name: faker.person.fullName(),
    email: faker.internet.email().toLowerCase(),
    phone: faker.phone.number('+91 9#########'),
    city: faker.helpers.arrayElement(CITIES),
    created_at: faker.date.past({ years: 1 }).toISOString(),
  }));

  const { data: insertedCustomers, error: customerError } = await supabase
    .from('customers')
    .insert(customers)
    .select();

  if (customerError) throw customerError;

  console.log('Seeding orders...');

  const orders = [];
  for (const customer of insertedCustomers ?? []) {
    const orderCount = faker.number.int({ min: 0, max: 6 });
    for (let i = 0; i < orderCount; i++) {
      orders.push({
        customer_id: customer.id,
        amount: faker.number.int({ min: 500, max: 8000 }),
        items: [
          {
            name: faker.commerce.productName(),
            qty: faker.number.int({ min: 1, max: 3 }),
            price: faker.number.int({ min: 300, max: 4000 }),
          },
        ],
        order_date: faker.date.past({ years: 1 }).toISOString(),
      });
    }
  }

  if (orders.length) {
    const { error: orderError } = await supabase.from('orders').insert(orders);
    if (orderError) throw orderError;
  }

  console.log(`Seeded ${insertedCustomers?.length ?? 0} customers and ${orders.length} orders.`);
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
