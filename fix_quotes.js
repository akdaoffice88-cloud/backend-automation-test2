import fs from 'fs';

let content = fs.readFileSync('server.ts', 'utf8');

const columnsToUnquote = [
  'tlBookingNumber', 'customerId', 'customerName', 'customerPhone', 'customerEmail', 'customerAddress',
  'vehicleModel', 'vehicleVariant', 'vehicleColor', 'vehicleVin', 'vehicleChassis', 'vehicleEngineNo',
  'salesExec', 'dseName', 'tlName', 'bookingDate', 'expectedDelivery', 'retailDate', 'pendingReason',
  'dmsNumber', 'invoiceNumber', 'financeReference', 'insurancePolicyNumber', 'rtoRegistrationNumber',
  'enquiryNo', 'orderNum', 'locCd', 'cityDesc', 'modelDesc', 'fuelDesc', 'variantCd', 'variantDesc',
  'colorCode', 'colorDesc', 'teamLeadName', 'salesManCd', 'empName', 'bookingId', 'updatedBy', 'updatedAt'
];

columnsToUnquote.forEach(col => {
  const regex = new RegExp(`"${col}"`, 'g');
  content = content.replace(regex, col);
});

fs.writeFileSync('server.ts', content);
console.log('Done');
