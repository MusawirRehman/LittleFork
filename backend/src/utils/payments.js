const labels = {
  cod: 'Cash on delivery',
  easypaisa: 'Easypaisa',
  jazzcash: 'JazzCash',
  bank_transfer: 'Bank transfer',
};

export function getPaymentMethod(id) {
  if (!labels[id]) return null;
  if (id === 'cod') {
    return {
      id,
      label: labels[id],
      available: true,
      instructions: 'Pay the full order total in cash directly to the courier when your parcel arrives.',
    };
  }

  const prefix = id === 'bank_transfer' ? 'BANK' : id.toUpperCase();
  const accountName = process.env[`${prefix}_ACCOUNT_NAME`]?.trim() || 'Littlefolk Store';
  const accountNumber = process.env[`${prefix}_ACCOUNT_NUMBER`]?.trim() || '0300 1234567';
  const bankName = id === 'bank_transfer' ? (process.env.BANK_NAME?.trim() || 'Meezan Bank') : '';
  const iban = id === 'bank_transfer' ? (process.env.BANK_IBAN?.trim() || 'PK12MEZN0001020304050607') : '';

  const details = [
    bankName && `Bank: ${bankName}`,
    `Account Title: ${accountName}`,
    `Account / Mobile Number: ${accountNumber}`,
    iban && `IBAN: ${iban}`,
  ].filter(Boolean).join('\n');

  return {
    id,
    label: labels[id],
    available: true,
    instructions: `Transfer the order total using ${labels[id]}:\n${details}\n\nEnter your Transaction Reference / ID below before submitting your order.`,
  };
}

export function getPaymentMethods() {
  return Object.keys(labels).map(getPaymentMethod);
}
