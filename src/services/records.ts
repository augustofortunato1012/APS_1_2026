import { clientStore, vehicleStore, orderStore } from '../repositories/records.js';
import { CrudService } from './CrudService.js';
import { validateClient, validateVehicle, validateOrder } from './validation.js';

export const clients = new CrudService(clientStore, 'Cliente', validateClient, 'E-mail já cadastrado.', 'Vínculo inválido.');
export const vehicles = new CrudService(vehicleStore, 'Veículo', validateVehicle, 'Placa já cadastrada.', 'Cliente informado não existe.');
export const orders = new CrudService(orderStore, 'Ordem de serviço', validateOrder, 'Ordem de serviço duplicada.', 'Veículo informado não existe.');
