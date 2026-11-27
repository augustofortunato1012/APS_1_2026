import { clientStore, vehicleStore, orderStore } from '../repositories/records.js';

export async function seedPreview() {
  const examples = [
    { name: 'Marina Alves', email: 'marina.alves@example.com', phone: '(41) 90000-0001', active: true },
    { name: 'Rafael Costa', email: 'rafael.costa@example.com', phone: '(41) 90000-0002', active: true },
    { name: 'Beatriz Lima', email: 'beatriz.lima@example.com', phone: '(41) 90000-0003', active: true },
    { name: 'Lucas Ribeiro', email: 'lucas.ribeiro@example.com', phone: '(41) 90000-0004', active: false },
  ];

  const examplesByClient = [
    [
      { brand: 'Volkswagen', model: 'Polo', year: 2026, license_plate: 'FIC1A01', active: true },
      { brand: 'Chevrolet', model: 'Equinox EV', year: 2025, license_plate: 'FIC1A02', active: true },
    ],
    [{ brand: 'Volkswagen', model: 'Amarok', year: 2025, license_plate: 'FIC2B01', active: true }],
    [
      { brand: 'Renault', model: 'Kangoo', year: 2025, license_plate: 'FIC3C01', active: true },
      { brand: 'Fiat', model: 'Fiorino', year: 2025, license_plate: 'FIC3C02', active: false },
    ],
    [{ brand: 'Chevrolet', model: 'Trailblazer', year: 2025, license_plate: 'FIC4D01', active: false }],
  ];

  for (const [index, client] of examples.entries()) {
    const { data } = await clientStore.insert(client);
    if (!data) throw new Error('Não foi possível cadastrar o cliente de exemplo.');
    for (const vehicle of examplesByClient[index]) {
      const result = await vehicleStore.insert({ ...vehicle, client_id: data.id });
      if (index === 0 && result.data) {
        await orderStore.insert({ vehicle_id: result.data.id, description: 'Revisão preventiva', amount_cents: 17500, status: 'open' });
      }
    }
  }
}
